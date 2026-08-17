import { DateTime } from 'luxon'
import { WarehouseScope, CustomerOrderStatus } from '@pentacore/models'
import type User from '#models/user'
import { type SalesPredictionsRequest, type SalesChartDataRequest } from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import db from '@adonisjs/lucid/services/db'
import PipelineRun from '#models/pipeline_run'

export class SalesService {
  private readonly excludedStatuses = [
    CustomerOrderStatus.CANCELLED,
    CustomerOrderStatus.RETURNED,
    CustomerOrderStatus.FOR_RETURN,
    CustomerOrderStatus.FAILED_TRANSIT,
  ]

  /**
   * Helper: Resolve warehouse UUIDs and human-readable store_ids (e.g. 'STORE_BULACAN')
   * into a unified list containing both forms so lookups in `model_predictions`
   * match regardless of whether predictions were saved with UUID or store code.
   */
  private async resolveStoreIdentifiers(
    storeIdOrWarehouseIds?: string | string[] | null
  ): Promise<string[]> {
    if (!storeIdOrWarehouseIds) return []
    const inputIds = Array.isArray(storeIdOrWarehouseIds)
      ? storeIdOrWarehouseIds
      : [storeIdOrWarehouseIds]
    if (inputIds.length === 0) return []

    // Cast id::text to avoid PostgreSQL throwing "invalid input syntax for type uuid"
    // when store code strings (e.g. 'STORE_BULACAN') are passed into a UUID column filter.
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

  // ---------------------------------------------------------------------------
  // Global Model Reliability Banner
  // GET /api/v1/sales/predictions/status
  // ---------------------------------------------------------------------------
  async getPredictionsStatus() {
    try {
      // Show the currently active champion (or the most recent run if no champion yet)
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

  // ---------------------------------------------------------------------------
  // Product Performance Table — all inventory variations with Inventory Position & Risk Status
  // GET /api/v1/sales/performance
  // ---------------------------------------------------------------------------
  async getProductPerformance(allowedWarehouseIds: string[] | null) {
    try {
      const now = DateTime.now().toUTC()
      const currentWeekStart = now.startOf('week')

      // Past 4 completed weeks (t-4 to t-1) used to evaluate prediction accuracy
      const weekStarts: string[] = []
      for (let i = 4; i >= 1; i--) {
        weekStarts.push(currentWeekStart.minus({ weeks: i }).toISODate()!)
      }

      // Step 1: all active variations joined to warehouses so each (sku, store) pair
      // has a row — this ensures every inventory product appears in the table.
      const variationsQuery = db
        .from('variations as v')
        .join('products as p', 'p.id', 'v.product_id')
        .join('warehouse_stocks as ws', 'ws.variation_id', 'v.id')
        .joinRaw('LEFT JOIN warehouses as w ON w.id = ws.warehouse_id')
        .select(
          'v.sku as skuId',
          'v.name as variantName',
          'p.name as productName',
          'p.type as movementType',
          'ws.warehouse_id as storeId',
          'w.store_id as storeCode',
          'w.name as storeName',
          'ws.critical_level as activeCriticalLevel',
          'ws.low_stock_level as activeLowStockLevel',
          'ws.buffer_stock as activeBufferStock',
          db.raw('SUM(COALESCE(ws.good, 0) - COALESCE(ws.reserved, 0)) as "onHandStock"')
        )
        .groupBy(
          'v.sku',
          'v.name',
          'p.name',
          'p.type',
          'ws.warehouse_id',
          'w.store_id',
          'w.name',
          'ws.critical_level',
          'ws.low_stock_level',
          'ws.buffer_stock'
        )

      if (allowedWarehouseIds) {
        variationsQuery.whereIn('ws.warehouse_id', allowedWarehouseIds)
      }

      const variations: {
        skuId: string
        variantName: string
        productName: string
        movementType: string | null
        storeId: string
        storeCode: string | null
        storeName: string
        onHandStock: string | number
        activeCriticalLevel: string | number
        activeLowStockLevel: string | number
        activeBufferStock: string | number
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

      // Step 2: on-order stock from confirmed purchase orders
      const onOrderQuery = db
        .from('inventory_order_items as ioi')
        .join('inventory_orders as io', 'io.id', 'ioi.inventory_order_id')
        .join('variations as v', 'v.id', 'ioi.variation_id')
        .where('io.type', 'purchase')
        .whereIn('io.status', ['pending', 'shipped'])
        .select(
          'v.sku as skuId',
          'io.warehouse_id as storeId',
          db.raw(
            'SUM(COALESCE(ioi.expected_amount, 0) - COALESCE(ioi.received, 0)) as "onOrderStock"'
          )
        )
        .groupBy('v.sku', 'io.warehouse_id')

      if (allowedWarehouseIds) {
        onOrderQuery.whereIn('io.warehouse_id', allowedWarehouseIds)
      }

      const onOrderRows: { skuId: string; storeId: string; onOrderStock: string | null }[] =
        await onOrderQuery

      const onOrderMap = new Map<string, number>()
      for (const r of onOrderRows as any[]) {
        onOrderMap.set(`${r.skuId}|${r.storeId}`, Math.max(0, Number(r.onOrderStock ?? 0)))
      }

      // Step 3: future 4-week forecasts (P10, P50, P90) to classify 5-tier stockout risk
      const futureWeeks = [1, 2, 3, 4].map((i) => currentWeekStart.plus({ weeks: i }).toISODate()!)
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

      // Step 4: past 4 weeks predictions (P50) per (sku, store)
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

      // Step 5: past 4 weeks actual sales per (sku, store)
      const fourWeeksAgo = currentWeekStart.minus({ weeks: 4 })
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
        .where('co.created_at', '>=', fourWeeksAgo.toJSDate())
        .where('co.created_at', '<', currentWeekStart.toJSDate())
        .select(
          'v.sku as skuId',
          'co.warehouse_id as storeId',
          db.raw(`DATE_TRUNC('week', co.created_at) AS weekStart`),
          db.raw(`SUM(coi.quantity) AS actualDemand`)
        )
        .groupByRaw(`v.sku, co.warehouse_id, DATE_TRUNC('week', co.created_at)`)

      if (allowedWarehouseIds) {
        actualQuery.whereIn('co.warehouse_id', allowedWarehouseIds)
      }

      const actualRows: {
        skuId: string
        storeId: string
        weekStart: Date
        actualDemand: string | null
      }[] = await actualQuery

      // Step 6: build maps and calculate metrics per item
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

      return variations.map((v) => {
        const onHandStock = Math.max(0, Number(v.onHandStock ?? 0))
        const onOrderStock = onOrderMap.get(`${v.skuId}|${v.storeId}`) ?? 0
        const inventoryPosition = onHandStock + onOrderStock

        // Try both warehouse UUID storeId and storeCode (e.g. STORE_BULACAN)
        const fPred = futurePredMap.get(`${v.skuId}|${v.storeId}`) ??
          (v.storeCode ? futurePredMap.get(`${v.skuId}|${v.storeCode}`) : undefined) ?? {
            p10: 0,
            p50: 0,
            p90: 0,
          }

        let riskStatus: 'Critical' | 'High Risk' | 'Moderate Risk' | 'Stable' | 'Overstock' =
          'Stable'

        if (inventoryPosition < fPred.p10) {
          riskStatus = 'Critical'
        } else if (inventoryPosition < fPred.p50) {
          riskStatus = 'High Risk'
        } else if (inventoryPosition < fPred.p90) {
          riskStatus = 'Moderate Risk'
        } else if (fPred.p90 > 0 && inventoryPosition > 2.5 * fPred.p90) {
          riskStatus = 'Overstock'
        } else {
          riskStatus = 'Stable'
        }

        const errors: { actual: number; predicted: number }[] = []
        for (const ws of weekStarts) {
          const predicted =
            predMap.get(`${v.skuId}|${v.storeId}|${ws}`) ??
            (v.storeCode ? predMap.get(`${v.skuId}|${v.storeCode}|${ws}`) : undefined) ??
            0
          const actual = actualMap.get(`${v.skuId}|${v.storeId}|${ws}`) ?? 0
          errors.push({ actual, predicted })
        }

        let skuMae: number | null = null
        let skuRmse: number | null = null

        if (errors.length > 0) {
          const sumAbsErrors = errors.reduce((acc, e) => acc + Math.abs(e.actual - e.predicted), 0)
          skuMae = Number((sumAbsErrors / errors.length).toFixed(4))
          const sumSquaredErrors = errors.reduce(
            (acc, e) => acc + Math.pow(e.actual - e.predicted, 2),
            0
          )
          skuRmse = Number(Math.sqrt(sumSquaredErrors / errors.length).toFixed(4))
        }

        return {
          skuId: v.skuId,
          variantName: v.variantName,
          productName: v.productName,
          movementType: v.movementType,
          storeId: v.storeId,
          storeName: v.storeName,
          inventoryPosition,
          onHandStock,
          onOrderStock,
          riskStatus,
          skuMae,
          skuRmse,
          // Active stock thresholds from warehouse_stocks
          activeCriticalLevel: Number(v.activeCriticalLevel ?? 0),
          activeLowStockLevel: Number(v.activeLowStockLevel ?? 0),
          activeBufferStock: Number(v.activeBufferStock ?? 0),
          // AI-recommended: 4-week cumulative forecast sums
          recommendedCriticalStock: fPred.p10,
          recommendedLowStock: fPred.p50,
          recommendedBufferStock: fPred.p90,
        }
      })
    } catch (error) {
      logger.error({ err: error }, 'SalesService.getProductPerformance: Error')
      throw error
    }
  }

  // ---------------------------------------------------------------------------
  // Apache ECharts 8-week chart series: 4 actual + 4 forecast weeks
  // GET /api/v1/sales/chart-data
  // ---------------------------------------------------------------------------
  async getChartData(request: SalesChartDataRequest) {
    try {
      const { skuId, storeId } = request
      const historicalWeeks = request.historicalWeeks ?? 4
      const now = DateTime.now().toUTC()
      const currentWeekStart = now.startOf('week')

      const resolvedStoreIds = await this.resolveStoreIdentifiers(storeId)

      // Past N weeks (t-historicalWeeks to t-1) — historical weeks strictly before the current week
      const historicalWeekStarts = Array.from({ length: historicalWeeks }, (_, i) =>
        currentWeekStart.minus({ weeks: historicalWeeks - i })
      )

      // Future 4 weeks (t+1 to t+4)
      const forecastWeeks = [1, 2, 3, 4].map((i) => currentWeekStart.plus({ weeks: i }))

      // --- Historical actual demand ---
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
        .where('co.created_at', '>=', historicalWeekStarts[0].toJSDate())
        .where('co.created_at', '<', currentWeekStart.toJSDate())
        .select(
          db.raw(`DATE_TRUNC('week', co.created_at) AS week_start`),
          db.raw(`SUM(coi.quantity) AS actual_demand`)
        )
        .groupByRaw(`DATE_TRUNC('week', co.created_at)`)

      if (storeId) {
        histQuery.where('co.warehouse_id', storeId)
      }

      const histRows: { week_start: Date; actual_demand: string | null }[] = await histQuery
      const histMap = new Map<string, number>()
      for (const r of histRows as any[]) {
        const key = DateTime.fromJSDate(new Date(r.week_start)).toUTC().startOf('week').toISODate()!
        histMap.set(key, Number(r.actual_demand ?? 0))
      }

      // --- Past predictions overlay (P10, P50, P90) for historical backtesting ---
      const historicalWeekDates = historicalWeekStarts.map((wk) => wk.toISODate()!)
      const pastPredQuery = db
        .from('model_predictions as mp')
        .where('mp.sku_id', skuId)
        .whereIn('mp.week_start', historicalWeekDates)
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
        // If multiple pipeline runs exist for the same week, use the latest (last inserted)
        pastPredMap.set(key, {
          p10: r.predicted_demand_p10 !== null ? Number(r.predicted_demand_p10) : null,
          p50: r.predicted_demand_p50 !== null ? Number(r.predicted_demand_p50) : null,
          p90: r.predicted_demand_p90 !== null ? Number(r.predicted_demand_p90) : null,
        })
      }

      // Build historical demand array with optional past prediction overlay
      const historicalDemand = historicalWeekStarts.map((wk) => {
        const key = wk.toISODate()!
        const pastPred = pastPredMap.get(key)
        return {
          weekStart: key,
          actualDemand: histMap.get(key) ?? 0,
          p10: pastPred?.p10 ?? null,
          p50: pastPred?.p50 ?? null,
          p90: pastPred?.p90 ?? null,
        }
      })

      // --- Forecast multi-quantile demand ---
      const forecastWeekDates = forecastWeeks.map((wk) => wk.toISODate()!)
      const forecastQuery = db
        .from('model_predictions as mp')
        .where('mp.sku_id', skuId)
        .whereIn('mp.week_start', forecastWeekDates)
        .select(
          'mp.week_start',
          'mp.predicted_demand_p10',
          'mp.predicted_demand_p50',
          'mp.predicted_demand_p90',
          'mp.uncertainty_range'
        )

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

      const forecastDemand = forecastWeeks.map((wk) => {
        const key = wk.toISODate()!
        const r = forecastMap.get(key)
        return {
          weekStart: key,
          p10: r ? Number(r.predicted_demand_p10 ?? 0) : 0,
          p50: r ? Number(r.predicted_demand_p50 ?? 0) : 0,
          p90: r ? Number(r.predicted_demand_p90 ?? 0) : 0,
          uncertaintyRange: r ? Number(r.uncertainty_range ?? 0) : 0,
        }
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

  // ---------------------------------------------------------------------------
  // Raw multi-quantile predictions query
  // GET /api/v1/sales/predictions
  // ---------------------------------------------------------------------------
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

  // ---------------------------------------------------------------------------
  // Historical demand for a single SKU (used by legacy / sku-metrics helpers)
  // GET /api/v1/sales/historical-demand
  // ---------------------------------------------------------------------------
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

  // ---------------------------------------------------------------------------
  // Per-SKU MAE & RMSE metrics
  // GET /api/v1/sales/sku-metrics
  // ---------------------------------------------------------------------------
  async getSkuLevelMetrics(skuId: string, storeId?: string) {
    try {
      const now = DateTime.now().toUTC()
      const currentWeekStart = now.startOf('week')
      const resolvedStoreIds = await this.resolveStoreIdentifiers(storeId)

      const weekStarts: string[] = []
      for (let i = 4; i >= 1; i--) {
        weekStarts.push(currentWeekStart.minus({ weeks: i }).toISODate()!)
      }

      // P50 predictions for the past 4 weeks
      const predQuery = db
        .from('model_predictions as mp')
        .where('mp.sku_id', skuId)
        .whereIn('mp.week_start', weekStarts)
        .select('mp.week_start', 'mp.predicted_demand_p50 as p50')

      if (storeId) {
        predQuery.whereIn('mp.store_id', resolvedStoreIds.length > 0 ? resolvedStoreIds : [storeId])
      }

      const predRows = await predQuery
      const predMap = new Map<string, number>()
      for (const r of predRows as any[]) {
        const key = DateTime.fromJSDate(new Date(r.week_start)).toUTC().startOf('week').toISODate()!
        predMap.set(key, (predMap.get(key) ?? 0) + Number(r.p50 ?? 0))
      }

      const fourWeeksAgo = currentWeekStart.minus({ weeks: 4 })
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
        .where('v.sku', skuId)
        .where('co.created_at', '>=', fourWeeksAgo.toJSDate())
        .where('co.created_at', '<', currentWeekStart.toJSDate())
        .select(
          db.raw(`DATE_TRUNC('week', co.created_at) AS week_start`),
          db.raw(`SUM(coi.quantity) AS actual_demand`)
        )
        .groupByRaw(`DATE_TRUNC('week', co.created_at)`)

      if (storeId) {
        actualQuery.where('co.warehouse_id', storeId)
      }

      const actualRows = await actualQuery
      const actualMap = new Map<string, number>()
      for (const r of actualRows as any[]) {
        const key = DateTime.fromJSDate(new Date(r.week_start)).toUTC().startOf('week').toISODate()!
        actualMap.set(key, Number(r.actual_demand))
      }

      const errors: { actual: number; predicted: number }[] = []
      for (const ws of weekStarts) {
        const actual = actualMap.get(ws) ?? 0
        const predicted = predMap.get(ws) ?? 0
        errors.push({ actual, predicted })
      }

      if (errors.length === 0) {
        return { skuMae: null, skuRmse: null }
      }

      const sumAbsErrors = errors.reduce((acc, e) => acc + Math.abs(e.actual - e.predicted), 0)
      const skuMae = Number((sumAbsErrors / errors.length).toFixed(4))

      const sumSquaredErrors = errors.reduce(
        (acc, e) => acc + Math.pow(e.actual - e.predicted, 2),
        0
      )
      const skuRmse = Number(Math.sqrt(sumSquaredErrors / errors.length).toFixed(4))

      return { skuMae, skuRmse }
    } catch (error) {
      logger.error(
        { err: error },
        'SalesService.getSkuLevelMetrics: Failed to compute SKU-level metrics'
      )
      throw error
    }
  }

  // ---------------------------------------------------------------------------
  // Update active stock thresholds for a specific (sku, store) pair
  // PUT /api/v1/forecast/stock-levels
  // ---------------------------------------------------------------------------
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

      logger.info(
        { skuId: request.skuId, storeId: request.storeId },
        'SalesService.updateStockLevels: Stock levels updated'
      )
    } catch (error) {
      logger.error({ err: error }, 'SalesService.updateStockLevels: Failed to update stock levels')
      throw error
    }
  }
}
