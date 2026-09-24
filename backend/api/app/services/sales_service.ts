import { DateTime } from 'luxon'
import {
  WarehouseScope,
  CustomerOrderStatus,
  type OperationalKpiSummary,
  type ProductPerformanceItem,
  type CategoryRevenueItem,
  type CategoryVariantStat,
} from '@pentacore/models'
import type User from '#models/user'
import { type SalesPredictionsRequest, type SalesChartDataRequest } from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import db from '@adonisjs/lucid/services/db'
import PipelineRun from '#models/pipeline_run'
import cache from '@adonisjs/cache/services/main'
import app from '@adonisjs/core/services/app'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import puppeteer from 'puppeteer'
import BrandSetting from '#models/brand_setting'
import {
  generateSalesReportHtml,
  type SalesReportTemplateData,
} from '#templates/sales_report_template'
import { resolveBrandLogoDataUri } from '#helpers/brand_logo_resolver'

export const PEAK_FORECAST_OVERSTOCK_MULTIPLIER = 2.0

export class SalesService {
  public static calculateRiskStatus(params: {
    inventoryPosition: number
    onHandStock: number
    fPred: { p10: number; p50: number; p90: number }
    abcClass?: string
    xyzClass?: string
  }): {
    demand4w: number
    baseRisk: 0 | 1 | 2 | 3 | 4
    riskDirection: 'under' | 'over' | 'neutral'
    skuDaysOfSupply: number | null
    turnoverAdjustment: number
    rawRisk: number
    finalRisk: number
    riskStatus: ProductPerformanceItem['riskStatus']
  } {
    const { inventoryPosition, onHandStock, fPred } = params
    const abcClass = params.abcClass ?? 'C'
    const xyzClass = params.xyzClass ?? 'X'

    let baseRisk: 0 | 1 | 2 | 3 | 4 = 0
    let riskDirection: 'under' | 'over' | 'neutral' = 'neutral'
    if (fPred.p10 > 0 && inventoryPosition <= 0) {
      baseRisk = 3
      riskDirection = 'under'
    } else if (fPred.p10 > 0 && inventoryPosition < fPred.p10) {
      baseRisk = 3
      riskDirection = 'under'
    } else if (fPred.p10 > 0 && inventoryPosition < fPred.p50) {
      baseRisk = 2
      riskDirection = 'under'
    } else if (fPred.p10 > 0 && inventoryPosition < fPred.p90) {
      baseRisk = 1
      riskDirection = 'under'
    } else if (
      fPred.p90 > 0 &&
      inventoryPosition > PEAK_FORECAST_OVERSTOCK_MULTIPLIER * fPred.p90
    ) {
      baseRisk = 4
      riskDirection = 'over'
    } else if (fPred.p90 === 0 && inventoryPosition > 0) {
      baseRisk = 4
      riskDirection = 'over'
    }

    const abcxyzDelta =
      (abcClass === 'A' ? 1 : abcClass === 'C' ? -1 : 0) +
      (xyzClass === 'Z' ? 1 : xyzClass === 'X' ? -1 : 0)

    // Forward-Looking Days of Supply = (On-Hand Stock / Daily Projected Demand) = (On-Hand Stock * 28) / D_4wk
    const demand4w = Math.round(Math.max(0, Number(fPred.p50 ?? 0)))
    let skuDaysOfSupply: number | null = null
    if (onHandStock === 0) {
      skuDaysOfSupply = 0.0
    } else if (demand4w <= 0) {
      // Positive on-hand stock, but zero forecasted demand in the upcoming 4 weeks (stagnant/dormant)
      skuDaysOfSupply = 999.0
    } else {
      skuDaysOfSupply = Number(((onHandStock * 28) / demand4w).toFixed(1))
    }

    // Direction-aware velocity adjustment:
    // - In an understock / stockout risk context: rapid depletion (< 30 days) intensifies urgency (+1)
    // - In an overstock context: stagnant stock (> 180 days or 999.0) intensifies overstock urgency (+1)
    let turnoverAdjustment = 0
    if (skuDaysOfSupply !== null) {
      if (riskDirection === 'under') {
        if (skuDaysOfSupply < 30) {
          turnoverAdjustment = 1
        }
      } else if (riskDirection === 'over') {
        if (skuDaysOfSupply > 180) {
          turnoverAdjustment = 1
        }
      }
    }
    const rawRisk = baseRisk + turnoverAdjustment + abcxyzDelta
    const finalRisk = Math.max(0, Math.min(4, Math.round(rawRisk)))
    const riskStatus: ProductPerformanceItem['riskStatus'] =
      riskDirection === 'over'
        ? 'Overstock'
        : finalRisk >= 3
          ? 'Critical'
          : finalRisk === 2
            ? 'High Risk'
            : finalRisk === 1
              ? 'Moderate Risk'
              : ('Stable' as ProductPerformanceItem['riskStatus'])

    return {
      demand4w,
      baseRisk,
      riskDirection,
      skuDaysOfSupply,
      turnoverAdjustment,
      rawRisk,
      finalRisk,
      riskStatus,
    }
  }

  private readonly excludedStatuses = [
    CustomerOrderStatus.CANCELLED,
    CustomerOrderStatus.RETURNED,
    CustomerOrderStatus.FOR_RETURN,
    CustomerOrderStatus.FAILED_TRANSIT,
  ]

  private async resolveStoreIdentifiers(
    storeIdOrWarehouseIds?: string | string[] | null
  ): Promise<string[]> {
    if (!storeIdOrWarehouseIds) return []
    const inputIds = Array.isArray(storeIdOrWarehouseIds)
      ? storeIdOrWarehouseIds
      : [storeIdOrWarehouseIds]
    if (inputIds.length === 0) return []

    const warehouses = await db
      .from('warehouses')
      .whereRaw(`id::text = ANY(?)`, [inputIds])
      .orWhereIn('store_id', inputIds)
      .select('id', 'store_id')

    const identifierSet = new Set<string>(inputIds.map((id) => String(id)))
    for (const w of warehouses) {
      if (w.id) identifierSet.add(String(w.id))
      if (w.store_id) identifierSet.add(String(w.store_id))
    }

    return Array.from(identifierSet)
  }

  private async getLatestPredictionRunId(): Promise<number | null> {
    const row = await db.from('model_predictions').max('pipeline_run_id as latestRunId').first()
    return row?.latestRunId ? Number(row.latestRunId) : null
  }

  private async getLatestForecastWeekStarts(latestRunId: number | null): Promise<string[]> {
    if (!latestRunId) {
      const currentWeekStart = DateTime.now().toUTC().startOf('week')
      return [1, 2, 3, 4].map((i) => currentWeekStart.plus({ weeks: i }).toISODate()!)
    }

    const rows = await db
      .from('model_predictions')
      .where('pipeline_run_id', latestRunId)
      .distinct('week_start')
      .orderBy('week_start', 'asc')

    const dates = [
      ...new Set(
        rows.map((r: any) =>
          DateTime.fromJSDate(new Date(r.week_start)).toUTC().startOf('week').toISODate()!
        )
      ),
    ]

    if (dates.length === 0) {
      const currentWeekStart = DateTime.now().toUTC().startOf('week')
      return [1, 2, 3, 4].map((i) => currentWeekStart.plus({ weeks: i }).toISODate()!)
    }

    return dates
  }

  async getPredictionsStatus() {
    try {
      const latestRun = await PipelineRun.query()
        .where((q) => q.where('model_role', 'champion').orWhereNull('model_role'))
        .orderBy('id', 'desc')
        .first()

      if (!latestRun) {
        return { isActive: false, latestRun: null }
      }

      const isActive = latestRun.status === 'running'
      const wmape = latestRun.validationWmape ?? null
      const globalAccuracyPct = wmape !== null ? Number((100 - wmape).toFixed(2)) : null

      return {
        isActive,
        latestRun: {
          id: latestRun.id,
          startedAt: latestRun.startedAt?.toISO() ?? null,
          completedAt: latestRun.completedAt?.toISO() ?? null,
          status: latestRun.status,
          errorMessage: latestRun.errorMessage,
          validationWmape: wmape,
          globalAccuracyPct,
          validationCoverageRate: latestRun.validationCoverageRate ?? null,
          validationPinballLoss: latestRun.validationPinballLoss ?? null,
          trainingType: latestRun.trainingType ?? null,
          isPromoted: latestRun.isPromoted ?? null,
          modelRole: latestRun.modelRole ?? null,
          modelVersion: latestRun.modelVersion ?? null,
        },
      }
    } catch (error) {
      logger.error({ err: error }, 'SalesService.getPredictionsStatus: Failed to fetch status')
      throw error
    }
  }

  async getProductPerformance(
    allowedWarehouseIds: string[] | null,
    forceRefresh = false
  ): Promise<ProductPerformanceItem[]> {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    const sanitizedWarehouseUuids = (allowedWarehouseIds ?? []).filter((id) => uuidRegex.test(id))

    if (
      allowedWarehouseIds &&
      allowedWarehouseIds.length > 0 &&
      sanitizedWarehouseUuids.length === 0
    ) {
      return []
    }

    const cacheKey =
      allowedWarehouseIds && allowedWarehouseIds.length > 0
        ? `sales:performance:${sanitizedWarehouseUuids.slice().sort().join(',')}`
        : 'sales:performance:all'

    if (forceRefresh) {
      await cache.delete({ key: cacheKey })
    }

    return await cache.getOrSet({
      key: cacheKey,
      ttl: '30m',
      factory: async () => {
        return await this.computeProductPerformance(allowedWarehouseIds, sanitizedWarehouseUuids)
      },
    })
  }

  private async computeProductPerformance(
    allowedWarehouseIds: string[] | null,
    sanitizedWarehouseUuids: string[]
  ): Promise<ProductPerformanceItem[]> {
    try {
      const now = DateTime.now().toUTC()
      const currentWeekStart = now.startOf('week')

      const weekStarts: string[] = []
      for (let i = 12; i >= 1; i--) {
        weekStarts.push(currentWeekStart.minus({ weeks: i }).toISODate()!)
      }

      const variationsQuery = db
        .from('variations as v')
        .join('products as p', 'p.id', 'v.product_id')
        .leftJoin('categories as c', 'c.id', 'p.category_id')
        .leftJoin('supplier_stocks as ss', 'ss.variation_id', 'v.id')
        .leftJoin('suppliers as sup', 'sup.id', 'ss.supplier_id')
        .join('warehouse_stocks as ws', 'ws.variation_id', 'v.id')
        .joinRaw('LEFT JOIN warehouses as w ON w.id = ws.warehouse_id')
        .joinRaw(
          'LEFT JOIN warehouse_prices as wp ON wp.variation_id = v.id AND wp.warehouse_id = ws.warehouse_id'
        )
        .select(
          'v.id as variationId',
          'v.sku as skuId',
          'v.name as variantName',
          'p.name as productName',
          'p.type as movementType',
          'c.name as categoryName',
          db.raw('MAX(sup.name) as "supplierName"'),
          'ws.warehouse_id as storeId',
          'w.store_id as storeCode',
          'w.name as storeName',
          'ws.critical_level as activeCriticalLevel',
          'ws.low_stock_level as activeLowStockLevel',
          'ws.buffer_stock as activeBufferStock',
          'v.buying_price as buyingPrice',
          'wp.price as warehousePrice',
          db.raw(
            'SUM(GREATEST(0, COALESCE(ws.good, 0) - COALESCE(ws.reserved, 0))) as "onHandStock"'
          ),
          db.raw('SUM(COALESCE(ws.reserved, 0)) as "reservedStock"')
        )
        .groupBy(
          'v.id',
          'v.sku',
          'v.name',
          'p.name',
          'p.type',
          'c.name',
          'ws.warehouse_id',
          'w.store_id',
          'w.name',
          'ws.critical_level',
          'ws.low_stock_level',
          'ws.buffer_stock',
          'v.buying_price',
          'wp.price'
        )

      if (allowedWarehouseIds && allowedWarehouseIds.length > 0) {
        if (sanitizedWarehouseUuids.length > 0) {
          variationsQuery.whereIn('ws.warehouse_id', sanitizedWarehouseUuids)
        } else {
          variationsQuery.whereRaw('1 = 0')
        }
      }

      const variations: {
        variationId: number
        skuId: string
        variantName: string
        productName: string
        movementType: string | null
        categoryName: string | null
        supplierName: string | null
        storeId: string
        storeCode: string | null
        storeName: string
        onHandStock: string | number
        reservedStock?: string | number
        activeCriticalLevel: string | number
        activeLowStockLevel: string | number
        activeBufferStock: string | number
        buyingPrice: string | number | null
        warehousePrice: string | number | null
      }[] = await variationsQuery

      if (variations.length === 0) {
        return []
      }

      const allSkuStorePairs = variations.map((v) => ({
        skuId: v.skuId,
        storeId: v.storeId,
        storeCode: v.storeCode,
      }))
      const allSkuIds = [...new Set(allSkuStorePairs.map((p) => p.skuId))]
      const rawStoreIds = [
        ...new Set(
          allSkuStorePairs.flatMap((p) => [p.storeId, p.storeCode].filter(Boolean) as string[])
        ),
      ]
      const allResolvedStoreIds = await this.resolveStoreIdentifiers(rawStoreIds)

      const onOrderQuery = db
        .from('inventory_order_items as ioi')
        .join('inventory_orders as io', 'io.id', 'ioi.inventory_order_id')
        .join('variations as v', 'v.id', 'ioi.variation_id')
        .where('io.type', 'purchase')
        .whereNotIn('io.status', ['draft', 'quote'])
        .select(
          'v.sku as skuId',
          'io.warehouse_id as storeId',
          db.raw(
            'SUM(GREATEST(0, COALESCE(ioi.expected_amount, 0) - COALESCE(ioi.received, 0))) as "onOrderStock"'
          )
        )
        .groupBy('v.sku', 'io.warehouse_id')

      if (allowedWarehouseIds && allowedWarehouseIds.length > 0) {
        if (sanitizedWarehouseUuids.length > 0) {
          onOrderQuery.whereIn('io.warehouse_id', sanitizedWarehouseUuids)
        } else {
          onOrderQuery.whereRaw('1 = 0')
        }
      }

      const onOrderRows: { skuId: string; storeId: string; onOrderStock: string | null }[] =
        await onOrderQuery

      const onOrderMap = new Map<string, number>()
      for (const r of onOrderRows as any[]) {
        onOrderMap.set(`${r.skuId}|${r.storeId}`, Math.max(0, Number(r.onOrderStock ?? 0)))
      }

      const latestRunId = await this.getLatestPredictionRunId()
      const futureWeeks = await this.getLatestForecastWeekStarts(latestRunId)

      const futurePredQuery = db
        .from('model_predictions as mp')
        .whereIn('mp.sku_id', allSkuIds)
        .whereIn('mp.store_id', allResolvedStoreIds)
        .whereIn('mp.week_start', futureWeeks)
        .select(
          'mp.sku_id as skuId',
          'mp.store_id as storeId',
          db.raw('SUM(COALESCE(mp.predicted_demand_p10, 0)) as d_p10'),
          db.raw('SUM(COALESCE(mp.predicted_demand_p50, 0)) as d_p50'),
          db.raw('SUM(COALESCE(mp.predicted_demand_p90, 0)) as d_p90')
        )
        .groupBy('mp.sku_id', 'mp.store_id')

      if (latestRunId) {
        futurePredQuery.where('mp.pipeline_run_id', latestRunId)
      }

      const futurePredRows: {
        skuId: string
        storeId: string
        d_p10: string
        d_p50: string
        d_p90: string
      }[] = await futurePredQuery

      const futurePredMap = new Map<string, { p10: number; p50: number; p90: number }>()
      for (const r of futurePredRows as any[]) {
        futurePredMap.set(`${r.skuId}|${r.storeId}`, {
          p10: Number(r.d_p10 ?? 0),
          p50: Number(r.d_p50 ?? 0),
          p90: Number(r.d_p90 ?? 0),
        })
      }

      const predQuery = db
        .from('model_predictions as mp')
        .whereIn('mp.sku_id', allSkuIds)
        .whereIn('mp.store_id', allResolvedStoreIds)
        .whereIn('mp.week_start', weekStarts)
        .select(
          'mp.sku_id as skuId',
          'mp.store_id as storeId',
          'mp.week_start as weekStart',
          'mp.predicted_demand_p50 as p50'
        )

      const predRows: { skuId: string; storeId: string; weekStart: Date; p50: string | null }[] =
        await predQuery

      const twelveWeeksAgo = currentWeekStart.minus({ weeks: 12 })
      const actualQuery = db
        .from('customer_order_items as coi')
        .join('customer_orders as co', 'co.id', 'coi.order_id')
        .join('variations as v', 'v.id', 'coi.variation_id')
        .joinRaw(
          `INNER JOIN (SELECT order_id, MAX(created_at) as latest_at FROM order_status_histories GROUP BY order_id) as latest_osh ON latest_osh.order_id = co.id`
        )
        .join('order_status_histories as osh', (join) => {
          join.on('osh.order_id', 'co.id').on('osh.created_at', 'latest_osh.latest_at')
        })
        .whereNotIn('osh.status', this.excludedStatuses)
        .whereIn('v.sku', allSkuIds)
        .where('co.created_at', '>=', twelveWeeksAgo.toJSDate())
        .where('co.created_at', '<', currentWeekStart.toJSDate())
        .select(
          'v.sku as skuId',
          'co.warehouse_id as storeId',
          db.raw(`DATE_TRUNC('week', co.created_at) AS weekStart`),
          db.raw(`SUM(coi.quantity) AS actualDemand`)
        )
        .groupByRaw(`v.sku, co.warehouse_id, DATE_TRUNC('week', co.created_at)`)

      if (allowedWarehouseIds && allowedWarehouseIds.length > 0) {
        if (sanitizedWarehouseUuids.length > 0) {
          actualQuery.whereIn('co.warehouse_id', sanitizedWarehouseUuids)
        } else {
          actualQuery.whereRaw('1 = 0')
        }
      }

      const actualRows: {
        skuId: string
        storeId: string
        weekStart: Date
        actualDemand: string | null
      }[] = await actualQuery

      const predMap = new Map<string, number>()
      for (const r of predRows as any[]) {
        const ws = DateTime.fromJSDate(new Date(r.weekStart)).toUTC().startOf('week').toISODate()!
        predMap.set(`${r.skuId}|${r.storeId}|${ws}`, Number(r.p50 ?? 0))
      }

      const actualMap = new Map<string, number>()
      for (const r of actualRows as any[]) {
        const ws = DateTime.fromJSDate(new Date(r.weekStart)).toUTC().startOf('week').toISODate()!
        actualMap.set(`${r.skuId}|${r.storeId}|${ws}`, Number(r.actualDemand ?? 0))
      }

      // Collect only proper UUID warehouse IDs for use in UUID-typed columns.
      // allResolvedStoreIds also contains human-readable store_id codes (e.g. "STORE_BULACAN")
      // which PostgreSQL cannot cast to uuid, causing a DatabaseError on unfiltered requests.
      const allWarehouseUuids = [...new Set(variations.map((v) => v.storeId))]

      const turnoverSince = now.minus({ days: 90 }).toJSDate()
      const turnoverCogsQuery = db
        .from('customer_order_items as coi')
        .join('customer_orders as co', 'co.id', 'coi.order_id')
        .join('variations as v', 'v.id', 'coi.variation_id')
        .whereIn(db.raw("LOWER(COALESCE(co.latest_status, ''))"), ['delivered', 'completed'])
        .where('co.created_at', '>=', turnoverSince)
        .select('v.sku as skuId', 'co.warehouse_id as storeId')
        .select(db.raw('SUM(coi.quantity * COALESCE(coi.unit_cost, v.buying_price, 0)) as cogs'))
        .groupBy('v.sku', 'co.warehouse_id')

      if (allowedWarehouseIds && allowedWarehouseIds.length > 0) {
        if (sanitizedWarehouseUuids.length > 0) {
          turnoverCogsQuery.whereIn('co.warehouse_id', sanitizedWarehouseUuids)
        } else {
          turnoverCogsQuery.whereRaw('1 = 0')
        }
      } else {
        turnoverCogsQuery.whereIn('co.warehouse_id', allWarehouseUuids)
      }

      const turnoverCogsRows = await turnoverCogsQuery

      const turnoverCogsMap = new Map<string, number>()
      for (const row of turnoverCogsRows as any[]) {
        turnoverCogsMap.set(`${row.skuId}|${row.storeId}`, Number(row.cogs ?? 0))
      }

      const abcValues = variations.map((v) => {
        const cogsVal = turnoverCogsMap.get(`${v.skuId}|${v.storeId}`)
        let totalVal = 0
        if (cogsVal !== undefined && cogsVal > 0) {
          totalVal = cogsVal
        } else {
          const totalUnits90d = weekStarts.reduce(
            (sum, week) => sum + (actualMap.get(`${v.skuId}|${v.storeId}|${week}`) ?? 0),
            0
          )
          totalVal = totalUnits90d * Number(v.buyingPrice ?? 0)
        }
        return {
          key: `${v.skuId}|${v.storeId}`,
          value: totalVal,
        }
      })
      const totalAbcValue = abcValues.reduce((sum, item) => sum + item.value, 0)
      const abcMap = new Map<string, 'A' | 'B' | 'C'>()
      let cumulativeAbcValue = 0
      for (const item of [...abcValues].sort(
        (a, b) => b.value - a.value || a.key.localeCompare(b.key)
      )) {
        cumulativeAbcValue += item.value
        const cumulativePercent =
          totalAbcValue > 0 ? (cumulativeAbcValue / totalAbcValue) * 100 : 100
        abcMap.set(item.key, cumulativePercent <= 80 ? 'A' : cumulativePercent <= 95 ? 'B' : 'C')
      }

      const computedAtIso = now.toISO()!
      const performanceRows: ProductPerformanceItem[] = variations.map((v) => {
        const onHandStock = Math.max(0, Number(v.onHandStock ?? 0))
        const onOrderStock = onOrderMap.get(`${v.skuId}|${v.storeId}`) ?? 0
        const inventoryPosition = onHandStock + onOrderStock

        const fPred = futurePredMap.get(`${v.skuId}|${v.storeId}`) ??
          (v.storeCode ? futurePredMap.get(`${v.skuId}|${v.storeCode}`) : undefined) ?? {
            p10: 0,
            p50: 0,
            p90: 0,
          }

        const abcClass = abcMap.get(`${v.skuId}|${v.storeId}`) ?? 'C'
        const recentDemand = weekStarts.map(
          (week) => actualMap.get(`${v.skuId}|${v.storeId}|${week}`) ?? 0
        )
        const meanDemand = recentDemand.reduce((sum, value) => sum + value, 0) / recentDemand.length
        const variance =
          recentDemand.reduce((sum, value) => sum + Math.pow(value - meanDemand, 2), 0) /
          recentDemand.length
        const coefficientOfVariation = meanDemand > 0 ? Math.sqrt(variance) / meanDemand : 0
        const xyzClass =
          coefficientOfVariation <= 0.1 ? 'X' : coefficientOfVariation <= 0.25 ? 'Y' : 'Z'
        const abcxyz = `${abcClass}${xyzClass}`
        const abcxyzDelta =
          (abcClass === 'A' ? 1 : abcClass === 'C' ? -1 : 0) +
          (xyzClass === 'Z' ? 1 : xyzClass === 'X' ? -1 : 0)
        const isCostComplete = Boolean(v.buyingPrice && Number(v.buyingPrice) > 0)

        const {
          demand4w,
          baseRisk,
          riskDirection,
          skuDaysOfSupply,
          turnoverAdjustment,
          rawRisk,
          finalRisk,
          riskStatus,
        } = SalesService.calculateRiskStatus({
          inventoryPosition,
          onHandStock,
          fPred,
          abcClass,
          xyzClass,
        })

        const unitSellingPrice = Number(v.warehousePrice ?? 0)
        const demandP10 = Math.round(Math.max(0, Number(fPred.p10 ?? 0)))
        const demandP90 = Math.round(Math.max(0, Number(fPred.p90 ?? 0)))
        const projectedRevenue = Number((demand4w * unitSellingPrice).toFixed(2))
        const pessimisticRevenue = Number((demandP10 * unitSellingPrice).toFixed(2))
        const optimisticRevenue = Number((demandP90 * unitSellingPrice).toFixed(2))

        return {
          variationId: v.variationId,
          skuId: v.skuId,
          variantName: v.variantName,
          productName: v.productName,
          movementType: v.movementType,
          categoryName: v.categoryName ?? null,
          supplierName: v.supplierName ?? null,
          abcxyz,
          totalNext4WkDemand: demand4w,
          unitSellingPrice,
          projectedRevenue,
          pessimisticRevenue,
          optimisticRevenue,
          demandP10,
          demandP90,
          riskBaseStatus: (baseRisk === 4
            ? 'Overstock'
            : baseRisk === 3
              ? 'Critical'
              : baseRisk === 2
                ? 'High Risk'
                : baseRisk === 1
                  ? 'Moderate Risk'
                  : 'Stable') as ProductPerformanceItem['riskBaseStatus'],
          riskDirection,
          turnoverAdjustment,
          abcxyzDelta,
          baseRisk,
          rawRisk,
          finalRisk,
          skuDaysOfSupply,
          isCostComplete,
          storeId: v.storeId,
          storeName: v.storeName,
          inventoryPosition,
          onHandStock,
          onOrderStock,
          riskStatus: riskStatus as ProductPerformanceItem['riskStatus'],
          criticalLevel: Number(v.activeCriticalLevel ?? 0),
          lowStockLevel: Number(v.activeLowStockLevel ?? 0),
          bufferStock: Number(v.activeBufferStock ?? 0),
          reservedStock: Number(v.reservedStock ?? 0),
          lastComputedAt: computedAtIso,
        } as ProductPerformanceItem
      })

      const computedAt = now.toJSDate()
      const insertRows = performanceRows.map((row) => {
        const baseRiskNumeric =
          row.riskBaseStatus === 'Overstock'
            ? 4
            : row.riskBaseStatus === 'Critical'
              ? 3
              : row.riskBaseStatus === 'High Risk'
                ? 2
                : row.riskBaseStatus === 'Moderate Risk'
                  ? 1
                  : 0

        const finalRiskNumeric =
          row.riskStatus === 'Overstock'
            ? 4
            : row.riskStatus === 'Critical'
              ? 3
              : row.riskStatus === 'High Risk'
                ? 2
                : row.riskStatus === 'Moderate Risk'
                  ? 1
                  : 0

        const cogsVal = turnoverCogsMap.get(`${row.skuId}|${row.storeId}`) ?? 0
        const onHand = Number(row.onHandStock ?? 0)
        const matchVar = variations.find((v) => v.skuId === row.skuId && v.storeId === row.storeId)
        const bp = Number(matchVar?.buyingPrice ?? 0)
        const avgInv = onHand * bp

        const recentDemand = weekStarts.map(
          (week) => actualMap.get(`${row.skuId}|${row.storeId}|${week}`) ?? 0
        )
        const meanDemand = recentDemand.reduce((sum, value) => sum + value, 0) / recentDemand.length
        const variance =
          recentDemand.reduce((sum, value) => sum + Math.pow(value - meanDemand, 2), 0) /
          recentDemand.length
        const stddevDemand = Math.sqrt(variance)
        const cvDemand = meanDemand > 0 ? stddevDemand / meanDemand : 0

        return {
          warehouse_id: row.storeId,
          variation_id: row.variationId,
          snapshot_date: now.toISODate(),
          inventory_position: Math.round(Number(row.inventoryPosition)),
          on_hand_available: Math.round(Number(row.onHandStock)),
          on_order_confirmed: Math.round(Number(row.onOrderStock)),
          total_next_4wk_demand: Math.round(Number(row.totalNext4WkDemand)),
          abc_class: row.abcxyz?.charAt(0) ?? 'C',
          xyz_class: row.abcxyz?.charAt(1) ?? 'X',
          abcxyz: row.abcxyz ?? 'CX',
          abcxyz_delta: row.abcxyzDelta ?? 0,
          base_risk: baseRiskNumeric,
          base_direction: row.riskDirection ?? 'neutral',
          turnover_adjustment: row.turnoverAdjustment ?? 0,
          raw_risk: Number(row.rawRisk ?? 0),
          final_risk: finalRiskNumeric,
          displayed_badge: row.riskStatus,
          cogs_90d: Number(cogsVal.toFixed(2)),
          avg_inventory: Number(avgInv.toFixed(2)),
          sku_turnover_90d: null,
          sku_days_of_supply: row.skuDaysOfSupply ?? null,
          sku_turnover_is_complete: Boolean(row.isCostComplete),
          demand_mean_12w: Number(meanDemand.toFixed(4)),
          demand_stddev_12w: Number(stddevDemand.toFixed(4)),
          cv_12w: Number(cvDemand.toFixed(4)),
          last_computed_at: computedAt,
        }
      })

      // Upsert in chunks to avoid the PostgreSQL 65,535 bind-parameter limit and to
      // eliminate the race condition that occurs when both /performance and
      // /operational-kpis call getProductPerformance concurrently: a delete+insert
      // pattern under READ COMMITTED allows two concurrent transactions to both delete
      // 0 rows then both insert, causing a unique constraint violation.
      // INSERT ... ON CONFLICT DO UPDATE is atomic and race-free by design.
      if (insertRows.length > 0) {
        // Use a parameterized raw INSERT ... ON CONFLICT DO UPDATE to ensure
        // compatibility with the runtime query API and avoid relying on
        // db.table(...).insert(...).onConflict which may not be available.
        const upsertChunkSize = 500

        const upsertChunkRaw = async (
          trx: any,
          table: string,
          rows: Record<string, any>[],
          conflictCols: string[]
        ) => {
          if (rows.length === 0) return

          const cols = Object.keys(rows[0])
          const insertColsSql = cols.map((c) => `"${c}"`).join(', ')

          // Build VALUES (...) with positional ? placeholders and bindings list
          const valuesSqlParts: string[] = []
          const bindings: any[] = []
          for (const row of rows) {
            const placeholders: string[] = []
            for (const col of cols) {
              placeholders.push('?')
              bindings.push(row[col])
            }
            valuesSqlParts.push(`(${placeholders.join(', ')})`)
          }

          const valuesSql = valuesSqlParts.join(', ')

          const updateCols = cols.filter((c) => !conflictCols.includes(c))
          const setAssignments = updateCols.map((c) => `"${c}" = EXCLUDED."${c}"`).join(', ')

          const sql = `INSERT INTO "${table}" (${insertColsSql}) VALUES ${valuesSql} ON CONFLICT (${conflictCols.map((c) => `"${c}"`).join(', ')}) DO UPDATE SET ${setAssignments}`

          // Use trx.rawQuery if available (Adonis Lucid), otherwise fallback to db.rawQuery
          if (trx && typeof trx.rawQuery === 'function') {
            await trx.rawQuery(sql, bindings)
          } else {
            await db.rawQuery(sql, bindings)
          }
        }

        for (let i = 0; i < insertRows.length; i += upsertChunkSize) {
          const chunk = insertRows.slice(i, i + upsertChunkSize)
          await db.transaction(async (trx) => {
            await upsertChunkRaw(trx, 'sku_warehouse_kpis', chunk, [
              'warehouse_id',
              'variation_id',
              'snapshot_date',
            ])
          })
        }
      }

      return performanceRows
    } catch (error) {
      logger.error({ err: error }, 'SalesService.computeProductPerformance: Error')
      throw error
    }
  }

  async getOperationalKpis(allowedWarehouseIds: string[] | null): Promise<OperationalKpiSummary> {
    try {
      const now = DateTime.now().toUTC()

      const stockValQuery = db
        .from('warehouse_stocks as ws')
        .join('variations as v', 'v.id', 'ws.variation_id')
        .select(
          db.raw(`
            SUM(
              CASE
                WHEN v.buying_price IS NOT NULL AND v.buying_price > 0
                THEN GREATEST(0, COALESCE(ws.good, 0)) * v.buying_price
                ELSE 0
              END
            ) AS total_inventory_cost
          `),
          db.raw(`
            COALESCE(
              BOOL_AND(
                COALESCE(ws.good, 0) <= 0
                OR (v.buying_price IS NOT NULL AND v.buying_price > 0)
              ),
              true
            ) AS is_cost_complete
          `),
          db.raw(`
            COUNT(
              CASE
                WHEN COALESCE(ws.good, 0) > 0
                  AND (v.buying_price IS NULL OR v.buying_price <= 0)
                THEN 1
              END
            )::int AS missing_cost_variation_count
          `),
          db.raw(`
            COALESCE(
              SUM(
                CASE
                  WHEN COALESCE(ws.good, 0) > 0
                    AND (v.buying_price IS NULL OR v.buying_price <= 0)
                  THEN GREATEST(0, COALESCE(ws.good, 0))
                  ELSE 0
                END
              ),
              0
            )::int AS missing_cost_units
          `)
        )

      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
      const sanitizedWarehouseUuids = (allowedWarehouseIds ?? []).filter((id) => uuidRegex.test(id))

      if (allowedWarehouseIds && allowedWarehouseIds.length > 0) {
        if (sanitizedWarehouseUuids.length > 0) {
          stockValQuery.whereIn('ws.warehouse_id', sanitizedWarehouseUuids)
        } else {
          stockValQuery.whereRaw('1 = 0')
        }
      }

      const [stockValRes] = await stockValQuery
      const totalInventoryValueAtCost = Number(
        Number(stockValRes?.total_inventory_cost ?? 0).toFixed(2)
      )
      const isCostComplete = Boolean(stockValRes?.is_cost_complete ?? true)
      const missingCostVariationCount = Number(stockValRes?.missing_cost_variation_count ?? 0)
      const missingCostUnits = Number(stockValRes?.missing_cost_units ?? 0)

      const previousQuarter = now.minus({ quarters: 1 })
      const quarterStart = previousQuarter.startOf('quarter')
      const nextQuarterStart = quarterStart.plus({ quarters: 1 })
      const quarterEnd = nextQuarterStart.minus({ milliseconds: 1 })

      // Compute COGS across all fulfilled customer orders within the quarter.
      const cogsQuery = db
        .from('customer_orders as co')
        .join('customer_order_items as coi', 'coi.order_id', 'co.id')
        .join('variations as v', 'v.id', 'coi.variation_id')
        .whereIn(db.raw("LOWER(COALESCE(co.latest_status, ''))"), ['delivered', 'completed'])
        .where('co.created_at', '>=', quarterStart.toJSDate())
        .where('co.created_at', '<', nextQuarterStart.toJSDate())
        .select(
          db.raw('SUM(coi.quantity * COALESCE(coi.unit_cost, v.buying_price, 0)) as cogs'),
          db.raw(
            'COUNT(DISTINCT CASE WHEN COALESCE(coi.unit_cost, v.buying_price, 0) <= 0 THEN v.id END)::int as missing_count'
          ),
          db.raw(
            'COALESCE(SUM(CASE WHEN COALESCE(coi.unit_cost, v.buying_price, 0) <= 0 THEN coi.quantity ELSE 0 END), 0)::int as missing_units'
          )
        )

      if (allowedWarehouseIds && allowedWarehouseIds.length > 0) {
        if (sanitizedWarehouseUuids.length > 0) {
          cogsQuery.whereIn('co.warehouse_id', sanitizedWarehouseUuids)
        } else {
          cogsQuery.whereRaw('1 = 0')
        }
      }

      const [cogsRow] = await cogsQuery
      const cogs = Number(cogsRow?.cogs ?? 0)

      // Calculate average inventory across the quarter using daily snapshot values.
      // If historical snapshots are missing or partial, fallback gracefully to current inventory value.
      const dailySnapshotQuery = db
        .from('inventory_snapshots as s')
        .join('inventory_snapshot_items as si', 'si.snapshot_id', 's.id')
        .join('variations as v', 'v.id', 'si.variation_id')
        .where('s.snapshot_date', '>=', quarterStart.toISODate()!)
        .where('s.snapshot_date', '<', nextQuarterStart.toISODate()!)
        .select(
          's.snapshot_date as snapshot_date',
          db.raw('SUM(GREATEST(0, si.good) * COALESCE(v.buying_price, 0)) as daily_value')
        )
        .groupBy('s.snapshot_date')

      if (allowedWarehouseIds && allowedWarehouseIds.length > 0) {
        if (sanitizedWarehouseUuids.length > 0) {
          dailySnapshotQuery.whereIn('s.warehouse_id', sanitizedWarehouseUuids)
        } else {
          dailySnapshotQuery.whereRaw('1 = 0')
        }
      }

      const dailySnapshotRows = await dailySnapshotQuery
      let avgInventory = totalInventoryValueAtCost

      if (dailySnapshotRows.length > 0) {
        const totalSnapshotValue = dailySnapshotRows.reduce(
          (sum: number, row: any) => sum + Number(row.daily_value ?? 0),
          0
        )
        const avgDailySnapshotValue = totalSnapshotValue / dailySnapshotRows.length
        if (avgDailySnapshotValue > 0) {
          avgInventory = avgDailySnapshotValue
        }
      }

      // 1. Calculate Inventory Value Trend (% vs 30 days prior snapshot)
      const prev30Date = now.minus({ days: 30 }).toISODate()!
      const prevSnapshotQuery = db
        .from('inventory_snapshots as s')
        .join('inventory_snapshot_items as si', 'si.snapshot_id', 's.id')
        .join('variations as v', 'v.id', 'si.variation_id')
        .where('s.snapshot_date', '<=', prev30Date)
        .select(
          's.snapshot_date as snapshot_date',
          db.raw('SUM(GREATEST(0, si.good) * COALESCE(v.buying_price, 0)) as total_val')
        )
        .groupBy('s.snapshot_date')
        .orderBy('s.snapshot_date', 'desc')
        .limit(1)

      if (allowedWarehouseIds && allowedWarehouseIds.length > 0) {
        if (sanitizedWarehouseUuids.length > 0) {
          prevSnapshotQuery.whereIn('s.warehouse_id', sanitizedWarehouseUuids)
        } else {
          prevSnapshotQuery.whereRaw('1 = 0')
        }
      }

      const [prevSnapshotRow] = await prevSnapshotQuery
      let inventoryValueTrendPct: number | null = null
      if (prevSnapshotRow && Number(prevSnapshotRow.total_val) > 0) {
        const prevVal = Number(prevSnapshotRow.total_val)
        inventoryValueTrendPct = Number(
          (((totalInventoryValueAtCost - prevVal) / prevVal) * 100).toFixed(1)
        )
      }

      // 2. Calculate Previous Quarter Inventory Turnover Variance
      const prevQuarterStart = quarterStart.minus({ quarters: 1 })

      const prevCogsQuery = db
        .from('customer_orders as co')
        .join('customer_order_items as coi', 'coi.order_id', 'co.id')
        .join('variations as v', 'v.id', 'coi.variation_id')
        .whereIn(db.raw("LOWER(COALESCE(co.latest_status, ''))"), ['delivered', 'completed'])
        .where('co.created_at', '>=', prevQuarterStart.toJSDate())
        .where('co.created_at', '<', quarterStart.toJSDate())
        .select(db.raw('SUM(coi.quantity * COALESCE(coi.unit_cost, v.buying_price, 0)) as cogs'))

      if (allowedWarehouseIds && allowedWarehouseIds.length > 0) {
        if (sanitizedWarehouseUuids.length > 0) {
          prevCogsQuery.whereIn('co.warehouse_id', sanitizedWarehouseUuids)
        } else {
          prevCogsQuery.whereRaw('1 = 0')
        }
      }

      const [prevCogsRow] = await prevCogsQuery
      const prevCogs = Number(prevCogsRow?.cogs ?? 0)

      const prevDailySnapshotQuery = db
        .from('inventory_snapshots as s')
        .join('inventory_snapshot_items as si', 'si.snapshot_id', 's.id')
        .join('variations as v', 'v.id', 'si.variation_id')
        .where('s.snapshot_date', '>=', prevQuarterStart.toISODate()!)
        .where('s.snapshot_date', '<', quarterStart.toISODate()!)
        .select(
          's.snapshot_date as snapshot_date',
          db.raw('SUM(GREATEST(0, si.good) * COALESCE(v.buying_price, 0)) as daily_value')
        )
        .groupBy('s.snapshot_date')

      if (allowedWarehouseIds && allowedWarehouseIds.length > 0) {
        if (sanitizedWarehouseUuids.length > 0) {
          prevDailySnapshotQuery.whereIn('s.warehouse_id', sanitizedWarehouseUuids)
        } else {
          prevDailySnapshotQuery.whereRaw('1 = 0')
        }
      }

      const prevDailySnapshotRows = await prevDailySnapshotQuery
      let prevAvgInventory = 0
      if (prevDailySnapshotRows.length > 0) {
        const totalPrevSnap = prevDailySnapshotRows.reduce(
          (sum: number, row: any) => sum + Number(row.daily_value ?? 0),
          0
        )
        prevAvgInventory = totalPrevSnap / prevDailySnapshotRows.length
      }

      let turnoverVariance: number | null = null
      const currentTurnover = avgInventory > 0 ? Number((cogs / avgInventory).toFixed(2)) : null
      if (currentTurnover !== null && prevAvgInventory > 0) {
        const prevTurnover = Number((prevCogs / prevAvgInventory).toFixed(2))
        turnoverVariance = Number((currentTurnover - prevTurnover).toFixed(2))
      }

      const quarterlyInventoryTurnover = {
        periodLabel: `Q${quarterStart.quarter} ${quarterStart.year}`,
        periodStart: quarterStart.toISODate()!,
        periodEnd: quarterEnd.toISODate()!,
        turnover: currentTurnover,
        cogs: Number(cogs.toFixed(2)),
        avgInventory: Number(avgInventory.toFixed(2)),
        isComplete: isCostComplete && Number(cogsRow?.missing_count ?? 0) === 0,
        missingCostVariationCount: missingCostVariationCount + Number(cogsRow?.missing_count ?? 0),
        missingCostUnits: missingCostUnits + Number(cogsRow?.missing_units ?? 0),
        turnoverVariance,
        previousQuarterLabel: `Q${prevQuarterStart.quarter} ${prevQuarterStart.year}`,
      }

      // 3. Calculate 4-Week Projected Revenue Summary
      const latestRunId = await this.getLatestPredictionRunId()
      const futureWeeks = await this.getLatestForecastWeekStarts(latestRunId)

      let resolvedWarehouseIdentifiers: string[] = []
      if (allowedWarehouseIds && allowedWarehouseIds.length > 0) {
        resolvedWarehouseIdentifiers = await this.resolveStoreIdentifiers(allowedWarehouseIds)
      }

      const innerFuturePredRevQuery = db
        .from('model_predictions as mp')
        .join('variations as v', 'v.sku', 'mp.sku_id')
        .joinRaw(
          "LEFT JOIN warehouses as w ON (w.store_id = mp.store_id OR (mp.store_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' AND w.id = mp.store_id::uuid))"
        )
        .leftJoin('warehouse_prices as wp', (join) => {
          join.on('wp.variation_id', 'v.id').on('wp.warehouse_id', 'w.id')
        })
        .whereIn('mp.week_start', futureWeeks)
        .select(
          'v.id as variation_id',
          'w.id as warehouse_id',
          db.raw(
            'ROUND(SUM(COALESCE(mp.predicted_demand_p10, 0))) * COALESCE(wp.price, 0) as sku_rev_p10'
          ),
          db.raw(
            'ROUND(SUM(COALESCE(mp.predicted_demand_p50, 0))) * COALESCE(wp.price, 0) as sku_rev_p50'
          ),
          db.raw(
            'ROUND(SUM(COALESCE(mp.predicted_demand_p90, 0))) * COALESCE(wp.price, 0) as sku_rev_p90'
          )
        )
        .groupBy('v.id', 'w.id', 'wp.price')

      if (latestRunId) {
        innerFuturePredRevQuery.where('mp.pipeline_run_id', latestRunId)
      }
      if (allowedWarehouseIds && allowedWarehouseIds.length > 0) {
        if (resolvedWarehouseIdentifiers.length > 0) {
          innerFuturePredRevQuery.whereIn('mp.store_id', resolvedWarehouseIdentifiers)
        } else {
          innerFuturePredRevQuery.whereRaw('1 = 0')
        }
      }

      const futurePredRevQuery = db
        .from(innerFuturePredRevQuery.as('sku_pred_rev'))
        .select(
          db.raw('COALESCE(SUM(sku_pred_rev.sku_rev_p10), 0) as rev_p10'),
          db.raw('COALESCE(SUM(sku_pred_rev.sku_rev_p50), 0) as rev_p50'),
          db.raw('COALESCE(SUM(sku_pred_rev.sku_rev_p90), 0) as rev_p90')
        )

      const [futureRevRow] = await futurePredRevQuery
      const projectedRevenue = Number(Number(futureRevRow?.rev_p50 ?? 0).toFixed(2))
      const pessimisticRevenue = Number(Number(futureRevRow?.rev_p10 ?? 0).toFixed(2))
      const optimisticRevenue = Number(Number(futureRevRow?.rev_p90 ?? 0).toFixed(2))

      // Historical Baseline: Gross revenue over preceding 4 weeks (28 days) based on catalog list price
      const fourWeeksAgo = now.minus({ days: 28 }).toJSDate()
      const baselineRevQuery = db
        .from('customer_orders as co')
        .join('customer_order_items as coi', 'coi.order_id', 'co.id')
        .join('variations as v', 'v.id', 'coi.variation_id')
        .leftJoin('warehouse_prices as wp', function (join) {
          join.on('wp.variation_id', '=', 'v.id').andOn('wp.warehouse_id', '=', 'co.warehouse_id')
        })
        .whereIn(db.raw("LOWER(COALESCE(co.latest_status, ''))"), ['delivered', 'completed'])
        .where('co.created_at', '>=', fourWeeksAgo)
        .select(db.raw('SUM(coi.quantity * COALESCE(wp.price, 0)) as actual_revenue'))

      if (allowedWarehouseIds && allowedWarehouseIds.length > 0) {
        if (sanitizedWarehouseUuids.length > 0) {
          baselineRevQuery.whereIn('co.warehouse_id', sanitizedWarehouseUuids)
        } else {
          baselineRevQuery.whereRaw('1 = 0')
        }
      }

      const [baselineRevRow] = await baselineRevQuery
      const baselineRevenue = Number(Number(baselineRevRow?.actual_revenue ?? 0).toFixed(2))

      const growthRatePct =
        baselineRevenue > 0
          ? Number((((projectedRevenue - baselineRevenue) / baselineRevenue) * 100).toFixed(1))
          : null
      const revenueVariance = Number((projectedRevenue - baselineRevenue).toFixed(2))

      const projectedRevenueSummary = {
        projectedRevenue,
        pessimisticRevenue,
        optimisticRevenue,
        baselineRevenue,
        growthRatePct,
        revenueVariance,
      }

      // 4. Calculate Category Revenue Contribution (Historical 28 Days & Projected 4 Weeks)
      const histCatSkuQuery = db
        .from('customer_orders as co')
        .join('customer_order_items as coi', 'coi.order_id', 'co.id')
        .join('variations as v', 'v.id', 'coi.variation_id')
        .join('products as p', 'p.id', 'v.product_id')
        .leftJoin('categories as c', 'c.id', 'p.category_id')
        .leftJoin('warehouse_prices as wp', function (join) {
          join.on('wp.variation_id', '=', 'v.id').andOn('wp.warehouse_id', '=', 'co.warehouse_id')
        })
        .whereIn(db.raw("LOWER(COALESCE(co.latest_status, ''))"), ['delivered', 'completed'])
        .where('co.created_at', '>=', fourWeeksAgo)
        .select(
          'c.id as category_id',
          db.raw("COALESCE(c.name, 'Uncategorized') as category_name"),
          'v.sku as sku',
          'v.name as variant_name',
          'p.name as product_name',
          db.raw('SUM(coi.quantity * COALESCE(wp.price, 0)) as revenue'),
          db.raw('SUM(coi.quantity) as units')
        )
        .groupBy('c.id', 'c.name', 'v.sku', 'v.name', 'p.name')

      if (allowedWarehouseIds && allowedWarehouseIds.length > 0) {
        if (sanitizedWarehouseUuids.length > 0) {
          histCatSkuQuery.whereIn('co.warehouse_id', sanitizedWarehouseUuids)
        } else {
          histCatSkuQuery.whereRaw('1 = 0')
        }
      }
      const histCatSkuRows = await histCatSkuQuery

      const projCatSkuQuery = db
        .from('model_predictions as mp')
        .join('variations as v', 'v.sku', 'mp.sku_id')
        .join('products as p', 'p.id', 'v.product_id')
        .leftJoin('categories as c', 'c.id', 'p.category_id')
        .joinRaw(
          "LEFT JOIN warehouses as w ON (w.store_id = mp.store_id OR (mp.store_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' AND w.id = mp.store_id::uuid))"
        )
        .leftJoin('warehouse_prices as wp', (join) => {
          join.on('wp.variation_id', 'v.id').on('wp.warehouse_id', 'w.id')
        })
        .whereIn('mp.week_start', futureWeeks)
        .select(
          'c.id as category_id',
          db.raw("COALESCE(c.name, 'Uncategorized') as category_name"),
          'v.sku as sku',
          'v.name as variant_name',
          'p.name as product_name',
          db.raw(
            'ROUND(SUM(COALESCE(mp.predicted_demand_p50, 0))) * COALESCE(wp.price, 0) as revenue'
          ),
          db.raw('ROUND(SUM(COALESCE(mp.predicted_demand_p50, 0))) as units')
        )
        .groupBy('c.id', 'c.name', 'v.sku', 'v.name', 'p.name', 'wp.price')

      if (latestRunId) {
        projCatSkuQuery.where('mp.pipeline_run_id', latestRunId)
      }

      if (allowedWarehouseIds && allowedWarehouseIds.length > 0) {
        if (resolvedWarehouseIdentifiers.length > 0) {
          projCatSkuQuery.whereIn('mp.store_id', resolvedWarehouseIdentifiers)
        } else {
          projCatSkuQuery.whereRaw('1 = 0')
        }
      }
      const projCatSkuRows = await projCatSkuQuery

      // Pre-seed catMap from registered warehouse inventory catalog so all categories
      // and variants physically stocked in the warehouse exist in the breakdown.
      const catalogQuery = db
        .from('categories as c')
        .join('products as p', 'p.category_id', 'c.id')
        .join('variations as v', 'v.product_id', 'p.id')
        .join('warehouse_stocks as ws', 'ws.variation_id', 'v.id')
        .leftJoin('warehouse_prices as wp', function (join) {
          join.on('wp.variation_id', '=', 'v.id').andOn('wp.warehouse_id', '=', 'ws.warehouse_id')
        })
        .where('ws.is_active', true)
        .select(
          'c.id as category_id',
          db.raw("COALESCE(c.name, 'Uncategorized') as category_name"),
          'v.sku as sku',
          'v.name as variant_name',
          'p.name as product_name',
          db.raw('COALESCE(wp.price, 0) as price')
        )
        .groupBy('c.id', 'c.name', 'v.sku', 'v.name', 'p.name', 'wp.price')

      if (allowedWarehouseIds && allowedWarehouseIds.length > 0) {
        if (sanitizedWarehouseUuids.length > 0) {
          catalogQuery.whereIn('ws.warehouse_id', sanitizedWarehouseUuids)
        } else {
          catalogQuery.whereRaw('1 = 0')
        }
      }

      const catalogRows = await catalogQuery

      interface CatAgg {
        categoryId: number | null
        categoryName: string
        projectedRevenue: number
        projectedUnits: number
        actualRevenue: number
        actualUnits: number
        projectedSkus: Array<{
          sku: string
          variantName: string
          productName: string
          revenue: number
          units: number
        }>
        actualSkus: Array<{
          sku: string
          variantName: string
          productName: string
          revenue: number
          units: number
        }>
        fallbackSkus: Array<{
          sku: string
          variantName: string
          productName: string
          revenue: number
          units: number
        }>
      }

      const catMap = new Map<string, CatAgg>()
      const getCatKey = (id: number | null, name: string) => `${id ?? 'null'}|${name}`

      // Initialize all catalog categories and record stocked fallback variants
      for (const row of catalogRows as any[]) {
        const rawCatId = row.category_id ?? row.categoryId ?? row.categoryid
        const catId =
          rawCatId !== null && rawCatId !== undefined && rawCatId !== '' ? Number(rawCatId) : null
        const catName = String(
          row.category_name ?? row.categoryName ?? row.categoryname ?? 'Uncategorized'
        )
        const key = getCatKey(catId, catName)
        if (!catMap.has(key)) {
          catMap.set(key, {
            categoryId: catId,
            categoryName: catName,
            projectedRevenue: 0,
            projectedUnits: 0,
            actualRevenue: 0,
            actualUnits: 0,
            projectedSkus: [],
            actualSkus: [],
            fallbackSkus: [],
          })
        }
        const item = catMap.get(key)!
        const skuStr = String(row.sku ?? '')
        if (skuStr && !item.fallbackSkus.some((s) => s.sku === skuStr)) {
          item.fallbackSkus.push({
            sku: skuStr,
            variantName: String(row.variant_name ?? row.variantName ?? row.variantname ?? ''),
            productName: String(row.product_name ?? row.productName ?? row.productname ?? ''),
            revenue: 0,
            units: 0,
          })
        }
      }

      for (const row of projCatSkuRows as any[]) {
        const rawCatId = row.category_id ?? row.categoryId ?? row.categoryid
        const catId =
          rawCatId !== null && rawCatId !== undefined && rawCatId !== '' ? Number(rawCatId) : null
        const catName = String(
          row.category_name ?? row.categoryName ?? row.categoryname ?? 'Uncategorized'
        )
        const key = getCatKey(catId, catName)
        if (!catMap.has(key)) {
          catMap.set(key, {
            categoryId: catId,
            categoryName: catName,
            projectedRevenue: 0,
            projectedUnits: 0,
            actualRevenue: 0,
            actualUnits: 0,
            projectedSkus: [],
            actualSkus: [],
            fallbackSkus: [],
          })
        }
        const item = catMap.get(key)!
        const rev = Number(Number(row.revenue ?? 0).toFixed(2))
        const units = Number(Number(row.units ?? 0).toFixed(2))
        item.projectedRevenue += rev
        item.projectedUnits += units
        item.projectedSkus.push({
          sku: String(row.sku ?? ''),
          variantName: String(row.variant_name ?? row.variantName ?? row.variantname ?? ''),
          productName: String(row.product_name ?? row.productName ?? row.productname ?? ''),
          revenue: rev,
          units: units,
        })
      }

      for (const row of histCatSkuRows as any[]) {
        const rawCatId = row.category_id ?? row.categoryId ?? row.categoryid
        const catId =
          rawCatId !== null && rawCatId !== undefined && rawCatId !== '' ? Number(rawCatId) : null
        const catName = String(
          row.category_name ?? row.categoryName ?? row.categoryname ?? 'Uncategorized'
        )
        const key = getCatKey(catId, catName)
        if (!catMap.has(key)) {
          catMap.set(key, {
            categoryId: catId,
            categoryName: catName,
            projectedRevenue: 0,
            projectedUnits: 0,
            actualRevenue: 0,
            actualUnits: 0,
            projectedSkus: [],
            actualSkus: [],
            fallbackSkus: [],
          })
        }
        const item = catMap.get(key)!
        const rev = Number(Number(row.revenue ?? 0).toFixed(2))
        const units = Number(Number(row.units ?? 0).toFixed(2))
        item.actualRevenue += rev
        item.actualUnits += units
        item.actualSkus.push({
          sku: String(row.sku ?? ''),
          variantName: String(row.variant_name ?? row.variantName ?? row.variantname ?? ''),
          productName: String(row.product_name ?? row.productName ?? row.productname ?? ''),
          revenue: rev,
          units: units,
        })
      }

      let totalCatProjRev = 0
      let totalCatActRev = 0
      for (const cat of catMap.values()) {
        cat.projectedRevenue = Number(cat.projectedRevenue.toFixed(2))
        cat.actualRevenue = Number(cat.actualRevenue.toFixed(2))
        cat.projectedUnits = Number(cat.projectedUnits.toFixed(1))
        cat.actualUnits = Number(cat.actualUnits.toFixed(1))
        totalCatProjRev += cat.projectedRevenue
        totalCatActRev += cat.actualRevenue
      }

      const categoryRevenueContribution: CategoryRevenueItem[] = []

      for (const cat of catMap.values()) {
        const projSharePct =
          totalCatProjRev > 0
            ? Number(((cat.projectedRevenue / totalCatProjRev) * 100).toFixed(1))
            : 0
        const actSharePct =
          totalCatActRev > 0 ? Number(((cat.actualRevenue / totalCatActRev) * 100).toFixed(1)) : 0

        let catGrowthRatePct: number | null = null
        if (cat.actualRevenue > 0) {
          catGrowthRatePct = Number(
            (((cat.projectedRevenue - cat.actualRevenue) / cat.actualRevenue) * 100).toFixed(1)
          )
        }

        // Top & Least Projected Variants
        cat.projectedSkus.sort((a, b) => b.revenue - a.revenue)
        let topProjectedVariant: CategoryVariantStat | null = null
        let leastProjectedVariant: CategoryVariantStat | null = null

        if (cat.projectedSkus.length > 0) {
          const top = cat.projectedSkus[0]
          const topShare =
            cat.projectedRevenue > 0
              ? Number(((top.revenue / cat.projectedRevenue) * 100).toFixed(1))
              : 100
          topProjectedVariant = {
            sku: top.sku,
            variantName: top.variantName,
            productName: top.productName,
            revenue: top.revenue,
            units: top.units,
            contributionPctOfCategory: topShare,
          }

          const least = cat.projectedSkus[cat.projectedSkus.length - 1]
          const leastShare =
            cat.projectedRevenue > 0
              ? Number(((least.revenue / cat.projectedRevenue) * 100).toFixed(1))
              : 100
          leastProjectedVariant = {
            sku: least.sku,
            variantName: least.variantName,
            productName: least.productName,
            revenue: least.revenue,
            units: least.units,
            contributionPctOfCategory: leastShare,
          }
        } else if (cat.fallbackSkus.length > 0) {
          const fallback = cat.fallbackSkus[0]
          topProjectedVariant = {
            sku: fallback.sku,
            variantName: fallback.variantName,
            productName: fallback.productName,
            revenue: 0,
            units: 0,
            contributionPctOfCategory: 0,
          }
          leastProjectedVariant = { ...topProjectedVariant }
        }

        const effectiveProjSkus =
          cat.projectedSkus.length > 0 ? cat.projectedSkus : cat.fallbackSkus
        const projectedVariants: CategoryVariantStat[] = effectiveProjSkus.map((s) => ({
          sku: s.sku,
          variantName: s.variantName,
          productName: s.productName,
          revenue: s.revenue,
          units: s.units,
          contributionPctOfCategory:
            cat.projectedRevenue > 0
              ? Number(((s.revenue / cat.projectedRevenue) * 100).toFixed(1))
              : 0,
        }))

        // Top & Least Actual Variants
        cat.actualSkus.sort((a, b) => b.revenue - a.revenue)
        let topActualVariant: CategoryVariantStat | null = null
        let leastActualVariant: CategoryVariantStat | null = null

        if (cat.actualSkus.length > 0) {
          const top = cat.actualSkus[0]
          const topShare =
            cat.actualRevenue > 0
              ? Number(((top.revenue / cat.actualRevenue) * 100).toFixed(1))
              : 100
          topActualVariant = {
            sku: top.sku,
            variantName: top.variantName,
            productName: top.productName,
            revenue: top.revenue,
            units: top.units,
            contributionPctOfCategory: topShare,
          }

          const least = cat.actualSkus[cat.actualSkus.length - 1]
          const leastShare =
            cat.actualRevenue > 0
              ? Number(((least.revenue / cat.actualRevenue) * 100).toFixed(1))
              : 100
          leastActualVariant = {
            sku: least.sku,
            variantName: least.variantName,
            productName: least.productName,
            revenue: least.revenue,
            units: least.units,
            contributionPctOfCategory: leastShare,
          }
        } else if (cat.fallbackSkus.length > 0) {
          const fallback = cat.fallbackSkus[0]
          topActualVariant = {
            sku: fallback.sku,
            variantName: fallback.variantName,
            productName: fallback.productName,
            revenue: 0,
            units: 0,
            contributionPctOfCategory: 0,
          }
          leastActualVariant = { ...topActualVariant }
        }

        const effectiveActSkus = cat.actualSkus.length > 0 ? cat.actualSkus : cat.fallbackSkus
        const actualVariants: CategoryVariantStat[] = effectiveActSkus.map((s) => ({
          sku: s.sku,
          variantName: s.variantName,
          productName: s.productName,
          revenue: s.revenue,
          units: s.units,
          contributionPctOfCategory:
            cat.actualRevenue > 0 ? Number(((s.revenue / cat.actualRevenue) * 100).toFixed(1)) : 0,
        }))

        categoryRevenueContribution.push({
          categoryId: cat.categoryId,
          categoryName: cat.categoryName,
          projectedRevenue: cat.projectedRevenue,
          projectedUnits: cat.projectedUnits,
          projectedContributionPct: projSharePct,
          topProjectedVariant,
          leastProjectedVariant,
          projectedVariants,
          actualRevenue: cat.actualRevenue,
          actualUnits: cat.actualUnits,
          actualContributionPct: actSharePct,
          topActualVariant,
          leastActualVariant,
          actualVariants,
          growthRatePct: catGrowthRatePct,
        })
      }

      // Sort descending by projected revenue, then by category name
      categoryRevenueContribution.sort((a, b) => {
        if (b.projectedRevenue !== a.projectedRevenue) {
          return b.projectedRevenue - a.projectedRevenue
        }
        return a.categoryName.localeCompare(b.categoryName)
      })

      return {
        totalInventoryValueAtCost,
        isCostComplete,
        missingCostVariationCount,
        missingCostUnits,
        inventoryValueTrendPct,
        quarterlyInventoryTurnover,
        projectedRevenueSummary,
        categoryRevenueContribution,
      } as OperationalKpiSummary
    } catch (error) {
      logger.error({ err: error }, 'SalesService.getOperationalKpis: Error')
      throw error
    }
  }

  async generateQuarterlySalesCsv(
    warehouseId: string,
    warehouseName: string,
    quarter?: number,
    year?: number,
    startDate?: string,
    endDate?: string,
    overrideRows?: unknown[]
  ): Promise<{ buffer: Buffer; filename: string; filePath: string }> {
    const rows =
      overrideRows ??
      (await this.#queryQuarterlySalesRows(warehouseId, quarter, year, startDate, endDate))
    const { targetQuarter, targetYear } = this.#resolveQuarterYear(quarter, year)

    type ReportRow = {
      skuId: string
      variantName: string
      isDiscounted: boolean
      unitsSold: number
      sellingPrice: number
      discounts: number
      grossRevenue: number
      netRevenue: number
      buyingPrice: number
      cogs: number
      grossProfit: number
      grossMargin: number | null
      markup: number | null
    }

    const reportRows: ReportRow[] = (rows as any[]).map((r) => {
      const unitsSold = Number(r.units_sold ?? 0)
      const sellingPrice = Number(r.selling_price ?? 0)
      const isDiscounted = Boolean(r.is_discounted)
      const grossRevenue = unitsSold * sellingPrice
      const netRevenue = isDiscounted ? Number(r.net_revenue ?? 0) : grossRevenue
      const discounts = isDiscounted ? Math.max(0, grossRevenue - netRevenue) : 0
      const buyingPrice = Number(r.buying_price ?? 0)
      const cogs = Number(r.cogs ?? 0)
      const grossProfit = netRevenue - cogs
      const grossMargin = netRevenue > 0 ? (grossProfit / netRevenue) * 100 : null
      const markup = cogs > 0 ? (grossProfit / cogs) * 100 : null

      const variantSuffix = isDiscounted ? '(discounted)' : '(regular)'
      const variantDisplayName = `${r.variantName} ${variantSuffix}`

      return {
        skuId: r.skuId,
        variantName: variantDisplayName,
        isDiscounted,
        unitsSold,
        sellingPrice,
        discounts,
        grossRevenue,
        netRevenue,
        buyingPrice,
        cogs,
        grossProfit,
        grossMargin,
        markup,
      }
    })

    // Summary footer
    const totalUnitsSold = reportRows.reduce((s, r) => s + r.unitsSold, 0)
    const totalGrossRevenue = reportRows.reduce((s, r) => s + r.grossRevenue, 0)
    const totalDiscounts = reportRows.reduce((s, r) => s + r.discounts, 0)
    const totalNetRevenue = reportRows.reduce((s, r) => s + r.netRevenue, 0)
    const totalCogs = reportRows.reduce((s, r) => s + r.cogs, 0)
    const totalGrossProfit = totalNetRevenue - totalCogs
    const totalGrossMargin = totalNetRevenue > 0 ? (totalGrossProfit / totalNetRevenue) * 100 : null
    const totalMarkup = totalCogs > 0 ? (totalGrossProfit / totalCogs) * 100 : null
    const avgSellingPrice = totalUnitsSold > 0 ? totalGrossRevenue / totalUnitsSold : 0
    const avgBuyingPrice = totalUnitsSold > 0 ? totalCogs / totalUnitsSold : 0

    const csvEscape = (val: string) => `"${String(val).replace(/"/g, '""')}"`
    const fmtCurrency = (n: number) => {
      const formatted = Math.abs(n).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
      return csvEscape(n < 0 ? `-₱ ${formatted}` : `₱ ${formatted}`)
    }
    const fmtPct = (n: number | null) => (n !== null ? `${n.toFixed(2)}%` : 'N/A')

    const header = [
      'Warehouse',
      'SKU',
      'Variant Name',
      'Units Sold',
      'Selling Price',
      'Discounts',
      'Gross Revenue',
      'Net Revenue',
      'Buying Price',
      'COGS',
      'Gross Profit',
      'Gross Margin %',
      'Markup %',
    ].join(',')

    const dataLines = reportRows.map((r) =>
      [
        csvEscape(warehouseName),
        csvEscape(r.skuId),
        csvEscape(r.variantName),
        r.unitsSold,
        fmtCurrency(r.sellingPrice),
        fmtCurrency(r.discounts),
        fmtCurrency(r.grossRevenue),
        fmtCurrency(r.netRevenue),
        fmtCurrency(r.buyingPrice),
        fmtCurrency(r.cogs),
        fmtCurrency(r.grossProfit),
        fmtPct(r.grossMargin),
        fmtPct(r.markup),
      ].join(',')
    )

    const summaryLine = [
      csvEscape('TOTAL / SUMMARY'),
      '""',
      '""',
      totalUnitsSold,
      fmtCurrency(avgSellingPrice),
      fmtCurrency(totalDiscounts),
      fmtCurrency(totalGrossRevenue),
      fmtCurrency(totalNetRevenue),
      fmtCurrency(avgBuyingPrice),
      fmtCurrency(totalCogs),
      fmtCurrency(totalGrossProfit),
      fmtPct(totalGrossMargin),
      fmtPct(totalMarkup),
    ].join(',')

    // UTF-8 BOM so Excel auto-detects encoding, and CRLF line endings matching inventory report
    const csvContent = '\uFEFF' + [header, ...dataLines, summaryLine].join('\r\n')

    const warehouseSlug = warehouseName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')

    const filename =
      startDate && endDate
        ? `sales_profitability_${warehouseSlug}_${startDate}_to_${endDate}.csv`
        : `quarterly_sales_profitability_${warehouseSlug}_${targetYear}_Q${targetQuarter}.csv`
    const uploadsDir = path.join(app.makePath('uploads'), 'sales')
    await mkdir(uploadsDir, { recursive: true })
    const filePath = path.join(uploadsDir, filename)
    const buffer = Buffer.from(csvContent, 'utf-8')
    await writeFile(filePath, buffer)

    logger.info(
      { filename, filePath, rows: reportRows.length },
      'SalesService.generateQuarterlySalesCsv: written'
    )
    return { buffer, filename, filePath }
  }

  async generateQuarterlySalesReportPdf(
    warehouseId: string,
    warehouseName: string,
    user: User,
    quarter?: number,
    year?: number,
    startDate?: string,
    endDate?: string
  ): Promise<{ pdfBuffer: Buffer; fileName: string }> {
    const rows = await this.#queryQuarterlySalesRows(warehouseId, quarter, year, startDate, endDate)
    const { targetQuarter, targetYear } = this.#resolveQuarterYear(quarter, year)

    let startDt: DateTime
    let endDt: DateTime
    let reportPeriodText: string
    let dateRangeSubtitle: string

    if (startDate && endDate) {
      startDt = DateTime.fromISO(startDate, { zone: 'utc' }).startOf('day')
      endDt = DateTime.fromISO(endDate, { zone: 'utc' }).endOf('day')
      reportPeriodText = 'Custom Range'
      dateRangeSubtitle = `${startDt.toFormat('LLL dd, yyyy')} – ${endDt.toFormat('LLL dd, yyyy')}`
    } else {
      startDt = DateTime.fromObject(
        { year: targetYear, month: (targetQuarter - 1) * 3 + 1, day: 1 },
        { zone: 'utc' }
      )
      endDt = startDt.plus({ quarters: 1 }).minus({ milliseconds: 1 })
      reportPeriodText = `${targetYear} Q${targetQuarter}`
      dateRangeSubtitle = `${startDt.toFormat('LLL dd, yyyy')} – ${endDt.toFormat('LLL dd, yyyy')}`
    }

    const startIso = startDt.toISO()!
    const endIso = endDt.toISO()!
    const nowIso = DateTime.now().toUTC().toISO()!

    const ledgerItems = (rows as any[]).map((r) => {
      const unitsSold = Number(r.units_sold ?? 0)
      const sellingPrice = Number(r.selling_price ?? 0)
      const isDiscounted = Boolean(r.is_discounted)
      const grossRevenue = unitsSold * sellingPrice
      const netRevenue = isDiscounted ? Number(r.net_revenue ?? 0) : grossRevenue
      const discounts = isDiscounted ? Math.max(0, grossRevenue - netRevenue) : 0
      const buyingPrice = Number(r.buying_price ?? 0)
      const cogs = Number(r.cogs ?? 0)
      const grossProfit = netRevenue - cogs
      const grossMargin = netRevenue > 0 ? (grossProfit / netRevenue) * 100 : null
      const markup = cogs > 0 ? (grossProfit / cogs) * 100 : null

      const variantSuffix = isDiscounted ? '(discounted)' : '(regular)'
      const variantDisplayName = `${r.variantName} ${variantSuffix}`

      return {
        sku: String(r.skuId),
        variantName: variantDisplayName,
        isDiscounted,
        unitsSold,
        sellingPrice,
        discounts,
        grossRevenue,
        netRevenue,
        buyingPrice,
        cogs,
        grossProfit,
        grossMargin,
        markup,
      }
    })

    const totalUnitsSold = ledgerItems.reduce((s, r) => s + r.unitsSold, 0)
    const totalGrossRevenue = ledgerItems.reduce((s, r) => s + r.grossRevenue, 0)
    const totalDiscounts = ledgerItems.reduce((s, r) => s + r.discounts, 0)
    const totalNetRevenue = ledgerItems.reduce((s, r) => s + r.netRevenue, 0)
    const totalCogs = ledgerItems.reduce((s, r) => s + r.cogs, 0)
    const totalGrossProfit = totalNetRevenue - totalCogs
    const grossMarginPct = totalNetRevenue > 0 ? (totalGrossProfit / totalNetRevenue) * 100 : null
    const markupPct = totalCogs > 0 ? (totalGrossProfit / totalCogs) * 100 : null
    const avgSellingPrice = totalUnitsSold > 0 ? totalGrossRevenue / totalUnitsSold : 0
    const avgBuyingPrice = totalUnitsSold > 0 ? totalCogs / totalUnitsSold : 0

    // ── Inventory Reconciliation Calculations ──────────────────────────────
    // 1. Current stock valuation at cost
    const currentCostValRes = await db
      .from('warehouse_stocks as ws')
      .join('variations as v', 'ws.variation_id', 'v.id')
      .join('products as p', 'v.product_id', 'p.id')
      .where('ws.warehouse_id', warehouseId)
      .whereNull('v.deleted_at')
      .whereNull('p.deleted_at')
      .select(db.raw('COALESCE(SUM(ws.good * COALESCE(v.buying_price, 0)), 0) as "currentCostVal"'))
      .first()
    const currentCostVal = Number(currentCostValRes?.currentCostVal || 0)

    // 2. Net cost movements between [start, now] to project backward beginning inventory
    const netCostSinceStartRes = await db
      .from('stock_movements as sm')
      .join('variations as v', 'sm.variation_id', 'v.id')
      .join('products as p', 'v.product_id', 'p.id')
      .where('sm.warehouse_id', warehouseId)
      .where('sm.created_at', '>=', startIso)
      .where('sm.created_at', '<=', nowIso)
      .whereNull('v.deleted_at')
      .whereNull('p.deleted_at')
      .select(
        db.raw('COALESCE(SUM(sm.quantity * COALESCE(v.buying_price, 0)), 0) as "netCostChange"')
      )
      .first()
    const netCostSinceStart = Number(netCostSinceStartRes?.netCostChange || 0)
    const beginningInventory = Math.max(0, currentCostVal - netCostSinceStart)

    // 3. Completed Purchase Orders cost received during the period
    const poPurchasesRes = await db
      .from('inventory_order_items as ioi')
      .join('inventory_orders as io', 'io.id', 'ioi.inventory_order_id')
      .join('variations as v', 'v.id', 'ioi.variation_id')
      .where('io.warehouse_id', warehouseId)
      .where('io.type', 'purchase')
      .where('io.status', 'completed')
      .where((builder) => {
        builder.whereBetween('io.completed_at', [startIso, endIso]).orWhere(function (b2) {
          b2.whereNull('io.completed_at').whereBetween('io.received_at', [startIso, endIso])
        })
      })
      .select(
        db.raw(
          'COALESCE(SUM(COALESCE(ioi.received, ioi.expected_amount, 0) * COALESCE(v.buying_price, 0)), 0) as "purchasesCost"'
        )
      )
      .first()
    const purchases = Number(poPurchasesRes?.purchasesCost || 0)

    // 4. Goods available for sale, COGS, and ending inventory
    const goodsAvailableForSale = beginningInventory + purchases
    const reconCogs = totalCogs
    const endingInventory = Math.max(0, goodsAvailableForSale - reconCogs)

    // 5. Efficiency metrics (Turnover & DIO)
    const averageInventory = (beginningInventory + endingInventory) / 2
    const inventoryTurnover =
      averageInventory > 0 && reconCogs > 0 ? reconCogs / averageInventory : 0
    const periodDays = Math.max(1, Math.round(endDt.diff(startDt, 'days').days) || 90)
    const daysInventoryOutstanding = inventoryTurnover > 0 ? periodDays / inventoryTurnover : 0

    // ── Branding & Actor Resolution ─────────────────────────────────────────
    const actorFullName =
      `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email || 'Pentacore Staff'
    const actorRole = (user as any).role?.name || 'Inventory Specialist'

    const companyNameSetting = await BrandSetting.findBy('key', 'company_name')
    const companyName = (companyNameSetting?.value as string) || 'Pentacore Trading & Supply Corp.'

    const logoDataUri = await resolveBrandLogoDataUri()

    const templateData: SalesReportTemplateData = {
      companyName,
      logoDataUri,
      reportPeriodText,
      dateRangeSubtitle,
      warehouseName,
      generatedAtIso: DateTime.now().toISO()!,
      actor: {
        fullName: actorFullName,
        roleName: actorRole,
      },
      kpis: {
        totalUnitsSold,
        avgSellingPrice,
        totalGrossRevenue,
        totalDiscounts,
        totalNetRevenue,
        avgBuyingPrice,
        totalCogs,
        totalGrossProfit,
        grossMarginPct,
        markupPct,
      },
      ledgerItems,
      reconciliation: {
        beginningInventory,
        purchases,
        goodsAvailableForSale,
        cogs: reconCogs,
        endingInventory,
        averageInventory,
        inventoryTurnover,
        daysInventoryOutstanding,
        periodDays,
      },
    }

    const htmlContent = generateSalesReportHtml(templateData)

    const launchOptions: Parameters<typeof puppeteer.launch>[0] = {
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    }

    if (process.env.PUPPETEER_EXECUTABLE_PATH) {
      launchOptions.executablePath = process.env.PUPPETEER_EXECUTABLE_PATH
    } else {
      launchOptions.channel = 'chrome'
    }

    const browser = await puppeteer.launch(launchOptions)

    try {
      const page = await browser.newPage()
      await page.setContent(htmlContent, { waitUntil: 'domcontentloaded' })

      const pdfUint8Array = await page.pdf({
        format: 'A4',
        landscape: true,
        printBackground: true,
        displayHeaderFooter: true,
        headerTemplate: '<div></div>',
        footerTemplate: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 8.5px; color: #475569; width: 100%; display: flex; justify-content: space-between; align-items: center; padding: 0 10mm; border-top: 1px solid #e2e8f0; margin-top: 4px;">
            <span><strong>Generated by:</strong> ${actorFullName}${actorRole ? ` (${actorRole})` : ''} &nbsp;|&nbsp; ${DateTime.now().toFormat('LLL dd, yyyy hh:mm a')}</span>
            <span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span>
          </div>
        `,
        margin: {
          top: '10mm',
          bottom: '14mm',
          left: '10mm',
          right: '10mm',
        },
      })

      const warehouseSlug = warehouseName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '')

      const fileName =
        startDate && endDate
          ? `sales_profitability_${warehouseSlug}_${startDate}_to_${endDate}.pdf`
          : `quarterly_sales_profitability_${warehouseSlug}_${targetYear}_Q${targetQuarter}.pdf`

      logger.info(
        'Successfully compiled sales & profitability report PDF (%s bytes)',
        pdfUint8Array.length
      )

      return {
        pdfBuffer: Buffer.from(pdfUint8Array),
        fileName,
      }
    } finally {
      await browser.close()
    }
  }

  // ── Private helpers ──────────────────────────────────────────────────────

  #resolveQuarterYear(
    quarter?: number,
    year?: number
  ): { targetQuarter: number; targetYear: number } {
    const now = DateTime.now().toUTC()
    const validQuarter =
      typeof quarter === 'number' && !Number.isNaN(quarter) && quarter >= 1 && quarter <= 4
        ? quarter
        : undefined
    const validYear =
      typeof year === 'number' && !Number.isNaN(year) && year > 2000 ? year : undefined

    const targetQuarter = validQuarter ?? now.minus({ quarters: 1 }).quarter
    const targetYear = validYear ?? (validQuarter ? now.year : now.minus({ quarters: 1 }).year)
    return { targetQuarter, targetYear }
  }

  async #queryQuarterlySalesRows(
    warehouseId: string,
    quarter?: number,
    year?: number,
    startDate?: string,
    endDate?: string
  ): Promise<unknown[]> {
    let startDt: DateTime
    let endDt: DateTime

    if (startDate && endDate) {
      startDt = DateTime.fromISO(startDate, { zone: 'utc' }).startOf('day')
      endDt = DateTime.fromISO(endDate, { zone: 'utc' }).endOf('day')
    } else {
      const { targetQuarter, targetYear } = this.#resolveQuarterYear(quarter, year)
      startDt = DateTime.fromObject(
        { year: targetYear, month: (targetQuarter - 1) * 3 + 1, day: 1 },
        { zone: 'utc' }
      )
      endDt = startDt.plus({ quarters: 1 })
    }

    return db
      .from('customer_order_items as coi')
      .join('customer_orders as co', 'co.id', 'coi.order_id')
      .join('variations as v', 'v.id', 'coi.variation_id')
      .leftJoin('warehouse_prices as wp', function (join) {
        join.on('wp.variation_id', '=', 'v.id').andOnVal('wp.warehouse_id', '=', warehouseId)
      })
      .where('co.warehouse_id', warehouseId)
      .whereIn(db.raw("LOWER(COALESCE(co.latest_status, ''))"), ['delivered', 'completed'])
      .where('co.created_at', '>=', startDt.toJSDate())
      .where('co.created_at', '<', endDt.toJSDate())
      .select(
        'v.sku as skuId',
        'v.name as variantName',
        db.raw('(coi.unit_price < COALESCE(wp.price, coi.unit_price)) as is_discounted'),
        db.raw('SUM(coi.quantity) as units_sold'),
        db.raw('COALESCE(MAX(wp.price), 0) as selling_price'),
        db.raw('SUM(coi.quantity * COALESCE(coi.unit_price, 0)) as net_revenue'),
        db.raw('MAX(COALESCE(coi.unit_cost, v.buying_price, 0)) as buying_price'),
        db.raw('SUM(coi.quantity * COALESCE(coi.unit_cost, v.buying_price, 0)) as cogs')
      )
      .groupByRaw('"v"."sku", "v"."name", (coi.unit_price < COALESCE(wp.price, coi.unit_price))')
      .orderByRaw('"v"."name" ASC, (coi.unit_price < COALESCE(wp.price, coi.unit_price)) ASC')
  }

  async getChartData(request: SalesChartDataRequest) {
    try {
      // Treat empty or whitespace-only storeId as not provided
      let { skuId, storeId, historicalWeeks, startDate, endDate, interval } = request as any

      if (typeof storeId === 'string' && storeId.trim() === '') {
        storeId = undefined
      }

      // Log incoming request parameters for diagnosis
      logger.info('getChartData: request', {
        skuId,
        storeId,
        historicalWeeks,
        startDate,
        endDate,
        interval,
      })

      // Validate date range early to fail fast on obvious client errors
      if (startDate && endDate) {
        const startCheck = DateTime.fromISO(startDate).toUTC()
        const endCheck = DateTime.fromISO(endDate).toUTC()
        if (endCheck < startCheck) {
          logger.warn('getChartData: invalid date range', { startDate, endDate, skuId, storeId })
          throw new Error('startDate must be before or equal to endDate')
        }
      }

      const latestForecastRunId = await this.getLatestPredictionRunId()
      const forecastWeekDates = await this.getLatestForecastWeekStarts(latestForecastRunId)
      const firstForecastWeekDt = DateTime.fromISO(forecastWeekDates[0]).toUTC().startOf('week')
      const forecastBaseWeek = firstForecastWeekDt.minus({ weeks: 1 })

      if (startDate) {
        const parsedStart = DateTime.fromISO(startDate).toUTC()
        if (!parsedStart.isValid) throw new Error('Invalid startDate format')
        if (parsedStart > firstForecastWeekDt.endOf('week')) {
          throw new Error('Start date must not be in the future')
        }
      }

      const resolvedStoreIds = await this.resolveStoreIdentifiers(storeId)

      // ─── Resolve date range and interval ──────────────────────────────────
      let start: DateTime
      let end: DateTime
      let resolvedInterval: 'daily' | 'weekly' | 'monthly' = 'weekly'

      if (startDate) {
        start = DateTime.fromISO(startDate).toUTC().startOf('day')
        end = endDate ? DateTime.fromISO(endDate).toUTC().endOf('day') : forecastBaseWeek

        if (interval) {
          resolvedInterval = interval
        } else {
          const diffDays = end.diff(start, 'days').days
          if (diffDays <= 90) {
            resolvedInterval = 'daily'
          } else if (diffDays <= 365) {
            resolvedInterval = 'weekly'
          } else {
            resolvedInterval = 'monthly'
          }
        }
      } else {
        const hw = historicalWeeks ?? 4
        start = forecastBaseWeek.minus({ weeks: hw })
        end = forecastBaseWeek
        resolvedInterval = 'weekly'
      }

      // ─── Generate historical timeline buckets ─────────────────────────────
      const historicalBuckets: DateTime[] = []
      let temp = start

      if (resolvedInterval === 'daily') {
        while (temp <= end) {
          historicalBuckets.push(temp)
          temp = temp.plus({ days: 1 })
        }
      } else if (resolvedInterval === 'weekly') {
        temp = temp.startOf('week')
        while (temp <= end) {
          historicalBuckets.push(temp)
          temp = temp.plus({ weeks: 1 })
        }
      } else {
        temp = temp.startOf('month')
        while (temp <= end) {
          historicalBuckets.push(temp)
          temp = temp.plus({ months: 1 })
        }
      }

      // ─── Map interval to postgres DATE_TRUNC unit ─────────────────────────
      let truncInterval = 'week'
      if (resolvedInterval === 'daily') truncInterval = 'day'
      else if (resolvedInterval === 'monthly') truncInterval = 'month'

      // Use a single trusted SQL expression for DATE_TRUNC to avoid parameterization differences
      const truncExpression = `DATE_TRUNC('${truncInterval}', co.created_at)`

      // ─── Query actual sales grouped by resolved interval ──────────────────
      const histQuery = db
        .from('customer_order_items as coi')
        .join('customer_orders as co', 'co.id', 'coi.order_id')
        .join('variations as v', 'v.id', 'coi.variation_id')
        .joinRaw(
          `INNER JOIN (SELECT order_id, MAX(created_at) as latest_at FROM order_status_histories GROUP BY order_id) as latest_osh ON latest_osh.order_id = co.id`
        )
        .join('order_status_histories as osh', (join) => {
          join.on('osh.order_id', 'co.id').on('osh.created_at', 'latest_osh.latest_at')
        })
        .whereNotIn('osh.status', this.excludedStatuses)
        .where('v.sku', skuId)
        .where('co.created_at', '>=', start.toJSDate())
        .where('co.created_at', '<=', end.toJSDate())
        .select(
          db.raw(`${truncExpression} AS time_bucket`),
          db.raw(`SUM(coi.quantity) AS actual_demand`)
        )
        .groupByRaw(truncExpression)

      if (storeId) {
        histQuery.where('co.warehouse_id', storeId)
      }

      const histRows: { time_bucket: Date; actual_demand: string | null }[] = await histQuery
      const histMap = new Map<string, number>()
      for (const r of histRows as any[]) {
        const key = DateTime.fromJSDate(new Date(r.time_bucket))
          .toUTC()
          .startOf(truncInterval as any)
          .toISODate()!
        histMap.set(key, Number(r.actual_demand ?? 0))
      }

      // ─── Query historical predictions (always weekly grain from DB) ───────
      const startMonday = start.startOf('week').toISODate()!
      const endMonday = end.endOf('week').toISODate()!

      const pastPredQuery = db
        .from('model_predictions as mp')
        .where('mp.sku_id', skuId)
        .where('mp.week_start', '>=', startMonday)
        .where('mp.week_start', '<=', endMonday)
        .select(
          'mp.week_start',
          'mp.predicted_demand_p10',
          'mp.predicted_demand_p50',
          'mp.predicted_demand_p90'
        )
        .orderBy('mp.week_start', 'asc')

      if (storeId) {
        pastPredQuery.whereIn(
          'mp.store_id',
          resolvedStoreIds.length > 0 ? resolvedStoreIds : [storeId]
        )
      }

      const pastPredRows: any[] = await pastPredQuery
      const pastPredMap = new Map<
        string,
        { p10: number | null; p50: number | null; p90: number | null }
      >()
      for (const r of pastPredRows) {
        const key = DateTime.fromJSDate(new Date(r.week_start)).toUTC().startOf('week').toISODate()!
        pastPredMap.set(key, {
          p10: r.predicted_demand_p10 !== null ? Number(r.predicted_demand_p10) : null,
          p50: r.predicted_demand_p50 !== null ? Number(r.predicted_demand_p50) : null,
          p90: r.predicted_demand_p90 !== null ? Number(r.predicted_demand_p90) : null,
        })
      }

      // ─── Build historical demand points ───────────────────────────────────
      const historicalDemand = historicalBuckets.map((bucketDt) => {
        const key = bucketDt.toISODate()!
        const actualDemand = histMap.get(key) ?? 0

        let p10: number | null = null
        let p50: number | null = null
        let p90: number | null = null

        if (resolvedInterval === 'daily') {
          // Scale weekly prediction down to a daily baseline
          const mondayKey = bucketDt.startOf('week').toISODate()!
          const pastPred = pastPredMap.get(mondayKey)
          if (pastPred) {
            p10 = pastPred.p10 !== null ? pastPred.p10 / 7 : null
            p50 = pastPred.p50 !== null ? pastPred.p50 / 7 : null
            p90 = pastPred.p90 !== null ? pastPred.p90 / 7 : null
          }
        } else if (resolvedInterval === 'weekly') {
          const pastPred = pastPredMap.get(key)
          if (pastPred) {
            p10 = pastPred.p10
            p50 = pastPred.p50
            p90 = pastPred.p90
          }
        } else {
          // Sum all weekly predictions whose Monday falls inside this month
          let p10Sum = 0
          let p50Sum = 0
          let p90Sum = 0
          let hasPred = false
          for (const [weekStartKey, pred] of pastPredMap.entries()) {
            const weekStartDt = DateTime.fromISO(weekStartKey)
            if (weekStartDt.year === bucketDt.year && weekStartDt.month === bucketDt.month) {
              p10Sum += pred.p10 ?? 0
              p50Sum += pred.p50 ?? 0
              p90Sum += pred.p90 ?? 0
              hasPred = true
            }
          }
          if (hasPred) {
            p10 = p10Sum
            p50 = p50Sum
            p90 = p90Sum
          }
        }

        return {
          weekStart: key,
          actualDemand,
          p10,
          p50,
          p90,
        }
      })

      // ─── Query fixed 4-week future forecasts ──────────────────────────────
      const forecastQuery = db
        .from('model_predictions as mp')
        .where('mp.sku_id', skuId)
        .whereIn('mp.week_start', forecastWeekDates)
        .select('mp.week_start')
        .select(
          db.raw('SUM(COALESCE(mp.predicted_demand_p10, 0)) as predicted_demand_p10'),
          db.raw('SUM(COALESCE(mp.predicted_demand_p50, 0)) as predicted_demand_p50'),
          db.raw('SUM(COALESCE(mp.predicted_demand_p90, 0)) as predicted_demand_p90'),
          db.raw('SUM(COALESCE(mp.uncertainty_range, 0)) as uncertainty_range')
        )
        .groupBy('mp.week_start')

      if (latestForecastRunId) {
        forecastQuery.where('mp.pipeline_run_id', latestForecastRunId)
      }

      if (storeId) {
        forecastQuery.whereIn(
          'mp.store_id',
          resolvedStoreIds.length > 0 ? resolvedStoreIds : [storeId]
        )
      }

      const forecastRows: any[] = await forecastQuery
      const forecastMap = new Map<string, any>()
      for (const r of forecastRows) {
        const key = DateTime.fromJSDate(new Date(r.week_start)).toUTC().startOf('week').toISODate()!
        forecastMap.set(key, r)
      }

      // ─── Build forecast points scaled to the resolved interval ────────────
      let forecastDemand: {
        weekStart: string
        p10: number
        p50: number
        p90: number
        uncertaintyRange: number
      }[] = []

      if (resolvedInterval === 'daily') {
        // Expand weekly forecasts into daily points (scaled by 1/7)
        const forecastDays = Array.from({ length: forecastWeekDates.length * 7 }, (_, i) =>
          firstForecastWeekDt.plus({ days: i })
        )
        forecastDemand = forecastDays.map((bucketDt) => {
          const key = bucketDt.toISODate()!
          const mondayKey = bucketDt.startOf('week').toISODate()!
          const r = forecastMap.get(mondayKey)
          return {
            weekStart: key,
            p10: r ? Number(r.predicted_demand_p10 ?? 0) / 7 : 0,
            p50: r ? Number(r.predicted_demand_p50 ?? 0) / 7 : 0,
            p90: r ? Number(r.predicted_demand_p90 ?? 0) / 7 : 0,
            uncertaintyRange: r ? Number(r.uncertainty_range ?? 0) / 7 : 0,
          }
        })
      } else if (resolvedInterval === 'weekly') {
        forecastDemand = forecastWeekDates.map((key) => {
          const r = forecastMap.get(key)
          return {
            weekStart: key,
            p10: r ? Number(r.predicted_demand_p10 ?? 0) : 0,
            p50: r ? Number(r.predicted_demand_p50 ?? 0) : 0,
            p90: r ? Number(r.predicted_demand_p90 ?? 0) : 0,
            uncertaintyRange: r ? Number(r.uncertainty_range ?? 0) : 0,
          }
        })
      } else {
        // Aggregate the forecast weeks into their respective calendar months
        const uniqueMonthStarts = Array.from(
          new Set(
            forecastWeekDates.map((wk) =>
              DateTime.fromISO(wk).toUTC().startOf('month').toISODate()!
            )
          )
        ).sort()

        forecastDemand = uniqueMonthStarts.map((monthKey) => {
          const monthDt = DateTime.fromISO(monthKey)
          let p10Sum = 0
          let p50Sum = 0
          let p90Sum = 0
          let uncSum = 0

          for (const wkKey of forecastWeekDates) {
            const wkDt = DateTime.fromISO(wkKey)
            const r = forecastMap.get(wkKey)
            if (r && wkDt.year === monthDt.year && wkDt.month === monthDt.month) {
              p10Sum += Number(r.predicted_demand_p10 ?? 0)
              p50Sum += Number(r.predicted_demand_p50 ?? 0)
              p90Sum += Number(r.predicted_demand_p90 ?? 0)
              uncSum += Number(r.uncertainty_range ?? 0)
            }
          }

          return {
            weekStart: monthKey,
            p10: p10Sum,
            p50: p50Sum,
            p90: p90Sum,
            uncertaintyRange: uncSum,
          }
        })
      }

      logger.info('getChartData: resolved', {
        resolvedInterval,
        start: start?.toISO(),
        end: end?.toISO(),
        resolvedStoreIds,
        historicalBucketsCount: historicalBuckets.length,
        histRowsCount: histRows.length,
        pastPredRowsCount: pastPredRows.length,
        forecastRowsCount: forecastRows.length,
        samplePastPredWeekStart: pastPredRows[0]?.week_start ?? null,
        sampleForecastWeekStart: forecastRows[0]?.week_start ?? null,
      })

      return {
        skuId,
        storeId: storeId ?? null,
        historicalDemand,
        forecastDemand,
      }
    } catch (error) {
      logger.error({ err: error }, 'SalesService.getChartData: Error')
      throw error
    }
  }

  async getPredictions(request: SalesPredictionsRequest, user: User) {
    try {
      const allowedWarehouses = user.warehouseAccess ?? null
      const isRestricted = user.warehouseScope === WarehouseScope.SPECIFIC

      logger.info(
        'SalesService.getPredictions: Fetching predictions. User restricted: %s',
        isRestricted
      )

      const query = db
        .from('model_predictions as mp')
        .leftJoin('variations as v', 'v.sku', 'mp.sku_id')
        .joinRaw(
          'LEFT JOIN warehouses as w ON w.id = mp.store_id::uuid OR w.store_id = mp.store_id'
        )
        .select(
          'mp.id',
          'mp.sku_id as skuId',
          'v.name as productName',
          'mp.store_id as storeId',
          'w.name as storeName',
          'mp.week_start as weekStart',
          'mp.predicted_demand_p10 as predictedDemandP10',
          'mp.predicted_demand_p50 as predictedDemandP50',
          'mp.predicted_demand_p90 as predictedDemandP90',
          'mp.uncertainty_range as uncertaintyRange',
          'mp.created_at as createdAt',
          'mp.updated_at as updatedAt'
        )

      if (isRestricted && allowedWarehouses) {
        const resolvedAllowed = await this.resolveStoreIdentifiers(allowedWarehouses)
        query.whereIn('mp.store_id', resolvedAllowed)
      }

      if (request.storeId) {
        const resolvedReq = await this.resolveStoreIdentifiers(request.storeId)
        query.whereIn('mp.store_id', resolvedReq)
      }
      if (request.skuId) {
        query.where('mp.sku_id', request.skuId)
      }
      if (request.fromDate) {
        query.where('mp.week_start', '>=', request.fromDate)
      }
      if (request.toDate) {
        query.where('mp.week_start', '<=', request.toDate)
      }

      query.orderBy('mp.week_start', 'asc').orderBy('mp.sku_id', 'asc')

      const rows = await query
      return rows.map((r: any) => ({
        ...r,
        predictedDemandP10: r.predictedDemandP10 !== null ? Number(r.predictedDemandP10) : null,
        predictedDemandP50: r.predictedDemandP50 !== null ? Number(r.predictedDemandP50) : null,
        predictedDemandP90: r.predictedDemandP90 !== null ? Number(r.predictedDemandP90) : null,
        uncertaintyRange: r.uncertaintyRange !== null ? Number(r.uncertaintyRange) : null,
      }))
    } catch (error) {
      logger.error({ err: error }, 'SalesService.getPredictions: Failed to fetch predictions')
      throw error
    }
  }

  async getHistoricalDemand(skuId: string, storeId?: string) {
    try {
      const query = db
        .from('customer_order_items as coi')
        .join('customer_orders as co', 'co.id', 'coi.order_id')
        .join('variations as v', 'v.id', 'coi.variation_id')
        .joinRaw(
          `INNER JOIN (SELECT order_id, MAX(created_at) as latest_at FROM order_status_histories GROUP BY order_id) as latest_osh ON latest_osh.order_id = co.id`
        )
        .join('order_status_histories as osh', (join) => {
          join.on('osh.order_id', 'co.id').on('osh.created_at', 'latest_osh.latest_at')
        })
        .whereNotIn('osh.status', this.excludedStatuses)
        .where('v.sku', skuId)
        .where('co.created_at', '>=', db.raw(`NOW() - INTERVAL '4 weeks'`))
        .select(
          db.raw(`DATE_TRUNC('week', co.created_at) AS week_start`),
          db.raw(`SUM(coi.quantity) AS actual_demand`)
        )
        .groupByRaw(`DATE_TRUNC('week', co.created_at)`)
        .orderBy('week_start', 'asc')

      if (storeId) {
        query.where('co.warehouse_id', storeId)
      }

      const rows = await query

      const salesMap = new Map<string, number>()
      for (const r of rows as any[]) {
        const key = DateTime.fromJSDate(new Date(r.week_start)).toUTC().startOf('week').toISODate()!
        salesMap.set(key, Number(r.actual_demand))
      }

      const now = DateTime.now().toUTC()
      const currentWeekStart = now.startOf('week')
      const paddedRows: { weekStart: string; actualDemand: number }[] = []

      for (let i = 3; i >= 0; i--) {
        const weekStart = currentWeekStart.minus({ weeks: i })
        const key = weekStart.toISODate()!
        paddedRows.push({
          weekStart: key,
          actualDemand: salesMap.get(key) ?? 0,
        })
      }

      return paddedRows
    } catch (error) {
      logger.error(
        { err: error },
        'SalesService.getHistoricalDemand: Failed to fetch historical demand'
      )
      throw error
    }
  }

  async updateStockLevels(request: {
    skuId: string
    storeId: string
    criticalLevel: number
    lowStockLevel: number
    bufferStock: number
  }) {
    try {
      const warehouseStock = await db
        .from('warehouse_stocks as ws')
        .join('variations as v', 'v.id', 'ws.variation_id')
        .where('v.sku', request.skuId)
        .where('ws.warehouse_id', request.storeId)
        .select('ws.id')
        .first()

      if (!warehouseStock) {
        throw new Error(
          `No warehouse_stocks record found for sku=${request.skuId} store=${request.storeId}`
        )
      }

      await db.from('warehouse_stocks').where('id', warehouseStock.id).update({
        critical_level: request.criticalLevel,
        low_stock_level: request.lowStockLevel,
        buffer_stock: request.bufferStock,
      })

      // Invalidate sales:performance cache so dashboard refetches fresh stock levels
      try {
        await cache.delete({ key: 'sales:performance:all' })
        if (request.storeId) {
          await cache.delete({ key: `sales:performance:${request.storeId}` })
        }
        await db.from('cache').where('key', 'like', 'sales:performance:%').delete()
      } catch (cacheErr) {
        logger.warn(
          { err: cacheErr },
          'SalesService.updateStockLevels: Failed to clear performance cache'
        )
      }

      logger.info(
        { skuId: request.skuId, storeId: request.storeId },
        'SalesService.updateStockLevels: Stock levels updated'
      )
    } catch (error) {
      logger.error({ err: error }, 'SalesService.updateStockLevels: Failed to update stock levels')
      throw error
    }
  }

  async getModelReliabilityAnalytics(filters?: {
    status?: string
    trainingType?: string
    startDate?: string
    endDate?: string
  }) {
    try {
      const champion = await PipelineRun.query()
        .where('model_role', 'champion')
        .where('status', 'success')
        .whereNotNull('validation_wmape')
        .orderBy('id', 'desc')
        .first()

      const championMetrics = {
        modelVersion: champion?.modelVersion ?? null,
        lastUpdated: champion?.completedAt?.toISO() ?? null,
        wmape: champion?.validationWmape ?? null,
        coverageRate: champion?.validationCoverageRate ?? null,
        pinballLoss: champion?.validationPinballLoss ?? null,
      }

      const now = DateTime.now().toUTC()
      const currentWeekStart = now.startOf('week')

      const holdoutWeeks: string[] = []
      for (let i = 8; i >= 1; i--) {
        holdoutWeeks.push(currentWeekStart.minus({ weeks: i }).toISODate()!)
      }

      const champRunId = champion?.id ?? null

      let stepCoverage: {
        step: number
        stepLabel: string
        coverageRatePct: number
        targetMinPct: number
        targetMaxPct: number
      }[] = []

      if (champRunId !== null) {
        const predRows: {
          sku_id: string
          store_id: string
          week_start: Date
          p10: string | null
          p90: string | null
        }[] = await db
          .from('model_predictions as mp')
          .where('mp.pipeline_run_id', champRunId)
          .whereIn('mp.week_start', holdoutWeeks)
          .select(
            'mp.sku_id',
            'mp.store_id',
            'mp.week_start',
            'mp.predicted_demand_p10 as p10',
            'mp.predicted_demand_p90 as p90'
          )

        const allSkuIds = [...new Set(predRows.map((r) => String(r.sku_id)))]
        const allStoreIds = [...new Set(predRows.map((r) => String(r.store_id)))]

        const actualRows: {
          sku_id: string
          store_id: string
          week_start: Date
          actual: string | null
        }[] =
          allSkuIds.length > 0 && allStoreIds.length > 0
            ? await db
                .from('customer_order_items as coi')
                .join('customer_orders as co', 'co.id', 'coi.order_id')
                .join('variations as v', 'v.id', 'coi.variation_id')
                .joinRaw(
                  `INNER JOIN (SELECT order_id, MAX(created_at) as latest_at FROM order_status_histories GROUP BY order_id) as latest_osh ON latest_osh.order_id = co.id`
                )
                .join('order_status_histories as osh', (join) => {
                  join.on('osh.order_id', 'co.id').on('osh.created_at', 'latest_osh.latest_at')
                })
                .whereNotIn('osh.status', this.excludedStatuses)
                .whereIn('v.sku', allSkuIds)
                .whereIn('co.warehouse_id', allStoreIds)
                .where('co.created_at', '>=', currentWeekStart.minus({ weeks: 8 }).toJSDate())
                .where('co.created_at', '<', currentWeekStart.toJSDate())
                .select(
                  'v.sku as sku_id',
                  'co.warehouse_id as store_id',
                  db.raw(`DATE_TRUNC('week', co.created_at) AS week_start`),
                  db.raw(`SUM(coi.quantity) AS actual`)
                )
                .groupByRaw(`v.sku, co.warehouse_id, DATE_TRUNC('week', co.created_at)`)
            : []

        const actualMap = new Map<string, number>()
        for (const r of actualRows as any[]) {
          const wk = DateTime.fromJSDate(new Date(r.week_start))
            .toUTC()
            .startOf('week')
            .toISODate()!
          actualMap.set(`${r.sku_id}|${r.store_id}|${wk}`, Number(r.actual ?? 0))
        }

        const stepBuckets: Map<number, { inBand: number; total: number }> = new Map(
          [1, 2, 3, 4].map((s) => [s, { inBand: 0, total: 0 }])
        )

        for (const r of predRows as any[]) {
          const wk = DateTime.fromJSDate(new Date(r.week_start)).toUTC().startOf('week')
          const weeksFromStart = currentWeekStart.diff(wk, 'weeks').weeks
          const step = Math.ceil(weeksFromStart / 2)
          if (step < 1 || step > 4) continue
          const bucket = stepBuckets.get(step)!
          const wkKey = `${r.sku_id}|${r.store_id}|${wk.toISODate()!}`
          const actual = actualMap.get(wkKey) ?? 0
          const p10 = Number(r.p10 ?? 0)
          const p90 = Number(r.p90 ?? 0)
          bucket.total++
          if (actual >= p10 && actual <= p90) bucket.inBand++
        }

        const totalSamples = Array.from(stepBuckets.values()).reduce((acc, b) => acc + b.total, 0)
        const fallbackCoverage = champion?.validationCoverageRate ?? 0

        stepCoverage = [1, 2, 3, 4].map((step) => {
          const bucket = stepBuckets.get(step)!
          const rate =
            totalSamples > 0 && bucket.total > 0
              ? (bucket.inBand / bucket.total) * 100
              : fallbackCoverage
          const labels = ['Week t+1', 'Week t+2', 'Week t+3', 'Week t+4']
          return {
            step,
            stepLabel: `Step ${step} (${labels[step - 1]})`,
            coverageRatePct: Number(rate.toFixed(2)),
            targetMinPct: 80.0,
            targetMaxPct: 90.0,
          }
        })
      } else {
        stepCoverage = [1, 2, 3, 4].map((step) => ({
          step,
          stepLabel: `Step ${step}`,
          coverageRatePct: champion?.validationCoverageRate ?? 0,
          targetMinPct: 80.0,
          targetMaxPct: 90.0,
        }))
      }

      const trendRows = await PipelineRun.query()
        .whereIn('model_role', ['champion', 'archived'])
        .where('status', 'success')
        .whereNotNull('validation_wmape')
        .orderBy('started_at', 'asc')

      const championWmapeTrend = trendRows.map((r) => ({
        runId: r.id,
        modelVersion: r.modelVersion ?? `v${r.id}`,
        promotedAt: r.startedAt?.toISO() ?? '',
        wmape: r.validationWmape!,
        modelRole: (r.modelRole ?? 'archived') as 'champion' | 'archived',
      }))

      const runsQuery = PipelineRun.query().orderBy('started_at', 'desc')

      if (filters?.status) {
        runsQuery.where('status', filters.status)
      }
      if (filters?.trainingType) {
        runsQuery.where('training_type', filters.trainingType)
      }
      if (filters?.startDate) {
        runsQuery.where('started_at', '>=', filters.startDate)
      }
      if (filters?.endDate) {
        runsQuery.where('started_at', '<=', filters.endDate)
      }

      const runs = await runsQuery

      const pipelineRuns = runs.map((r) => ({
        id: r.id,
        startedAt: r.startedAt?.toISO() ?? '',
        completedAt: r.completedAt?.toISO() ?? null,
        status: r.status as 'success' | 'failed' | 'running',
        errorMessage: r.errorMessage ?? null,
        validationWmape: r.validationWmape ?? null,
        validationCoverageRate: r.validationCoverageRate ?? null,
        validationPinballLoss: r.validationPinballLoss ?? null,
        trainingType: r.trainingType ?? null,
        isPromoted: r.isPromoted ?? null,
        modelRole: (r.modelRole ?? null) as
          'champion' | 'challenger' | 'archived' | 'rejected' | null,
        modelVersion: r.modelVersion ?? null,
      }))

      const latestRun = await PipelineRun.query().orderBy('started_at', 'desc').first()
      const latestRunTime = latestRun
        ? (latestRun.completedAt ?? latestRun.startedAt)?.toJSDate()
        : null

      const latestKpiRow = await db
        .from('sku_warehouse_kpis')
        .max('last_computed_at as max_computed')
        .first()
      const latestKpiTime = latestKpiRow?.max_computed ? new Date(latestKpiRow.max_computed) : null

      let combinedLatestTime: Date | null = null
      if (latestRunTime && latestKpiTime) {
        combinedLatestTime = latestRunTime > latestKpiTime ? latestRunTime : latestKpiTime
      } else {
        combinedLatestTime = latestRunTime ?? latestKpiTime ?? null
      }

      const lastCalculationTimestamp = combinedLatestTime
        ? DateTime.fromJSDate(combinedLatestTime).toUTC().toISO()
        : null

      return {
        championMetrics,
        stepCoverage,
        championWmapeTrend,
        pipelineRuns,
        lastCalculationTimestamp,
      }
    } catch (error) {
      logger.error({ err: error }, 'SalesService.getModelReliabilityAnalytics: Error')
      throw error
    }
  }
}
