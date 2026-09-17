import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { inject } from '@adonisjs/core'
import { DateTime } from 'luxon'
import puppeteer from 'puppeteer'
import db from '@adonisjs/lucid/services/db'
import logger from '@adonisjs/core/services/logger'
import { Exception } from '@adonisjs/core/exceptions'
import {
  type InventoryReportSummaryResponse,
  type InventoryLedgerResponse,
  type InventoryLedgerItem,
  type DamageBreakdownItem,
  type InventoryReportKpis,
  type InventoryReportValuation,
  type StockStatusDistribution,
  type InventoryReportTimeframePreset,
  WarehouseScope,
  StockMovementTransaction,
  InventoryStatus,
} from '@pentacore/models'
import { type InventoryReportParams } from '@pentacore/validators'
import User from '#models/user'
import Warehouse from '#models/warehouse'
import BrandSetting from '#models/brand_setting'
import {
  generateInventoryReportHtml,
  type InventoryReportTemplateData,
} from '#templates/inventory_report_template'

@inject()
export class InventoryReportsService {
  /**
   * Normalizes the reporting timeframe into start and end DateTime instances.
   */
  public resolveTimeframe(
    preset?: InventoryReportTimeframePreset | string,
    startDate?: string,
    endDate?: string
  ): { start: DateTime; end: DateTime; presetName: string } {
    const now = DateTime.now()

    if (preset === 'today') {
      return {
        start: now.startOf('day'),
        end: now.endOf('day'),
        presetName: 'today',
      }
    }

    if (preset === 'yesterday') {
      const yest = now.minus({ days: 1 })
      return {
        start: yest.startOf('day'),
        end: yest.endOf('day'),
        presetName: 'yesterday',
      }
    }

    if (preset === 'this_week') {
      return {
        start: now.startOf('week'),
        end: now.endOf('day'),
        presetName: 'this_week',
      }
    }

    if (preset === 'last_week') {
      const lastWeek = now.minus({ weeks: 1 })
      return {
        start: lastWeek.startOf('week'),
        end: lastWeek.endOf('week'),
        presetName: 'last_week',
      }
    }

    if (preset === 'this_month' || !preset) {
      return {
        start: now.startOf('month'),
        end: now.endOf('day'),
        presetName: 'this_month',
      }
    }

    if (preset === 'last_month') {
      const lastMonth = now.minus({ months: 1 })
      return {
        start: lastMonth.startOf('month'),
        end: lastMonth.endOf('month'),
        presetName: 'last_month',
      }
    }

    if (preset === 'this_quarter') {
      return {
        start: now.startOf('quarter'),
        end: now.endOf('day'),
        presetName: 'this_quarter',
      }
    }

    if (preset === 'this_year') {
      return {
        start: now.startOf('year'),
        end: now.endOf('day'),
        presetName: 'this_year',
      }
    }

    if (preset === 'custom' || startDate || endDate) {
      const parsedStart = startDate ? DateTime.fromISO(startDate) : now.startOf('month')
      const parsedEnd = endDate ? DateTime.fromISO(endDate) : now.endOf('day')

      return {
        start: parsedStart.isValid ? parsedStart.startOf('day') : now.startOf('month'),
        end: parsedEnd.isValid ? parsedEnd.endOf('day') : now.endOf('day'),
        presetName: 'custom',
      }
    }

    return {
      start: now.startOf('month'),
      end: now.endOf('day'),
      presetName: 'this_month',
    }
  }

  /**
   * Resolves the warehouse scope based on user permissions and query parameters.
   */
  public async resolveWarehouseScope(
    requestedWarehouseId: string | undefined,
    user: User
  ): Promise<{
    activeWarehouseIds: string[] | null
    warehouseId: string
    warehouseName: string
  }> {
    await user.load('warehouses')
    const allowedWarehouses = user.warehouseAccess ?? null
    const isRestricted = user.warehouseScope === WarehouseScope.SPECIFIC

    let activeWarehouseIds: string[] | null = null
    let warehouseId = requestedWarehouseId || 'all'
    let warehouseName = 'All Warehouses'

    if (warehouseId && warehouseId !== 'all') {
      if (isRestricted && allowedWarehouses) {
        if (!allowedWarehouses.includes(warehouseId)) {
          throw new Exception('Unauthorized to access requested warehouse', { status: 403 })
        }
        activeWarehouseIds = [warehouseId]
      } else {
        activeWarehouseIds = [warehouseId]
      }

      const wh = await Warehouse.find(warehouseId)
      warehouseName = wh ? wh.name : 'Selected Warehouse'
    } else {
      if (isRestricted && allowedWarehouses) {
        activeWarehouseIds = allowedWarehouses
        if (allowedWarehouses.length === 1) {
          const wh = await Warehouse.find(allowedWarehouses[0])
          warehouseName = wh ? wh.name : 'Assigned Warehouse'
          warehouseId = allowedWarehouses[0]
        } else {
          warehouseName = `Assigned Warehouses (${allowedWarehouses.length})`
        }
      } else {
        activeWarehouseIds = null
        warehouseName = 'All Warehouses'
      }
    }

    return { activeWarehouseIds, warehouseId, warehouseName }
  }

  /**
   * Fetches the high-level inventory report summary, KPI cards, valuations, and damage root causes.
   */
  public async getSummary(
    params: InventoryReportParams,
    user: User
  ): Promise<InventoryReportSummaryResponse> {
    const { start, end, presetName } = this.resolveTimeframe(
      params.preset,
      params.startDate,
      params.endDate
    )
    const { activeWarehouseIds, warehouseId, warehouseName } = await this.resolveWarehouseScope(
      params.warehouseId,
      user
    )

    const startIso = start.toSQL()!
    const endIso = end.toSQL()!
    const nowIso = DateTime.now().toSQL()!

    const applyVariationFilters = (queryBuilder: any) => {
      if (params.categoryId) {
        queryBuilder.where('p.category_id', params.categoryId)
      }
      if (params.subCategoryId) {
        queryBuilder.where('p.sub_category_id', params.subCategoryId)
      }
      if (params.search) {
        const searchTerm = `%${params.search.trim().toLowerCase()}%`
        queryBuilder.where((builder: any) => {
          builder
            .whereRaw('LOWER(v.name) LIKE ?', [searchTerm])
            .orWhereRaw('LOWER(v.sku) LIKE ?', [searchTerm])
            .orWhereRaw('LOWER(p.name) LIKE ?', [searchTerm])
        })
      }
    }

    // 1. Current stock balances & reservations
    let currentStockQuery = db
      .from('warehouse_stocks as ws')
      .join('variations as v', 'ws.variation_id', 'v.id')
      .join('products as p', 'v.product_id', 'p.id')
      .joinRaw(
        'LEFT JOIN warehouse_prices as wp ON wp.variation_id = ws.variation_id AND wp.warehouse_id = ws.warehouse_id'
      )
      .whereNull('v.deleted_at')
      .whereNull('p.deleted_at')

    if (activeWarehouseIds && activeWarehouseIds.length > 0) {
      currentStockQuery = currentStockQuery.whereIn('ws.warehouse_id', activeWarehouseIds)
    }
    applyVariationFilters(currentStockQuery)

    const currentStockResult = await currentStockQuery
      .select(
        db.raw('COALESCE(SUM(ws.good), 0) as "currentGood"'),
        db.raw('COALESCE(SUM(ws.semi_damaged), 0) as "currentSemiDamaged"'),
        db.raw('COALESCE(SUM(ws.damaged), 0) as "currentDamaged"'),
        db.raw('COALESCE(SUM(ws.reserved), 0) as "currentReserved"'),
        db.raw('COALESCE(SUM(ws.good * COALESCE(v.buying_price, 0)), 0) as "totalCostValue"'),
        db.raw('COALESCE(SUM(ws.good * COALESCE(wp.price, 0)), 0) as "totalRetailValue"')
      )
      .first()

    const currentGood = Number(currentStockResult?.currentGood || 0)
    const currentReserved = Number(currentStockResult?.currentReserved || 0)
    const totalStockCostValue = Number(currentStockResult?.totalCostValue || 0)
    const totalStockRetailValue = Number(currentStockResult?.totalRetailValue || 0)

    // 2. Stock Movements during the requested period [start, end]
    let movementsPeriodQuery = db
      .from('stock_movements as sm')
      .join('variations as v', 'sm.variation_id', 'v.id')
      .join('products as p', 'v.product_id', 'p.id')
      .where('sm.created_at', '>=', startIso)
      .where('sm.created_at', '<=', endIso)
      .whereNull('v.deleted_at')
      .whereNull('p.deleted_at')

    if (activeWarehouseIds && activeWarehouseIds.length > 0) {
      movementsPeriodQuery = movementsPeriodQuery.whereIn('sm.warehouse_id', activeWarehouseIds)
    }
    applyVariationFilters(movementsPeriodQuery)

    const movementsPeriodResult = await movementsPeriodQuery
      .select(
        // Inflow: Purchase orders and inventory receipts
        db.raw(
          `COALESCE(SUM(CASE WHEN sm.transaction_type IN ('${StockMovementTransaction.PURCHASE}', '${StockMovementTransaction.INVENTORY_RECEIPT}') AND sm.quantity > 0 THEN sm.quantity ELSE 0 END), 0) as "inflow"`
        ),
        // Released: Sales / Outbound dispatches
        db.raw(
          `COALESCE(SUM(CASE WHEN sm.transaction_type = '${StockMovementTransaction.SALE}' THEN ABS(sm.quantity) ELSE 0 END), 0) as "released"`
        ),
        // Returns: Customer return restocks
        db.raw(
          `COALESCE(SUM(CASE WHEN sm.transaction_type = '${StockMovementTransaction.RETURN}' AND sm.quantity > 0 THEN sm.quantity ELSE 0 END), 0) as "returns"`
        ),
        // Transfers In & Out
        db.raw(
          `COALESCE(SUM(CASE WHEN sm.transaction_type = '${StockMovementTransaction.TRANSFER}' AND sm.quantity > 0 THEN sm.quantity ELSE 0 END), 0) as "transfersIn"`
        ),
        db.raw(
          `COALESCE(SUM(CASE WHEN sm.transaction_type = '${StockMovementTransaction.TRANSFER}' AND sm.quantity < 0 THEN ABS(sm.quantity) ELSE 0 END), 0) as "transfersOut"`
        ),
        // Adjustments (General non-damage stock adjustments)
        db.raw(
          `COALESCE(SUM(CASE WHEN sm.transaction_type = '${StockMovementTransaction.ADJUSTMENT}' THEN sm.quantity ELSE 0 END), 0) as "adjustments"`
        )
      )
      .first()

    const inflow = Number(movementsPeriodResult?.inflow || 0)
    const released = Number(movementsPeriodResult?.released || 0)
    const returns = Number(movementsPeriodResult?.returns || 0)
    const transfersIn = Number(movementsPeriodResult?.transfersIn || 0)
    const transfersOut = Number(movementsPeriodResult?.transfersOut || 0)
    const adjustments = Number(movementsPeriodResult?.adjustments || 0)

    // 3. Stock Movements between [start, now] to project backwards starting stock
    let movementsSinceStartQuery = db
      .from('stock_movements as sm')
      .join('variations as v', 'sm.variation_id', 'v.id')
      .join('products as p', 'v.product_id', 'p.id')
      .where('sm.created_at', '>=', startIso)
      .where('sm.created_at', '<=', nowIso)
      .whereNull('v.deleted_at')
      .whereNull('p.deleted_at')

    if (activeWarehouseIds && activeWarehouseIds.length > 0) {
      movementsSinceStartQuery = movementsSinceStartQuery.whereIn(
        'sm.warehouse_id',
        activeWarehouseIds
      )
    }
    applyVariationFilters(movementsSinceStartQuery)

    const netChangeSinceStartResult = await movementsSinceStartQuery
      .select(db.raw('COALESCE(SUM(sm.quantity), 0) as "netChange"'))
      .first()

    const netChangeSinceStart = Number(netChangeSinceStartResult?.netChange || 0)
    const beginningStock = Math.max(0, currentGood - netChangeSinceStart)

    // 4. Stock Movements between [end, now] to calculate ending stock at period close
    let movementsSinceEndQuery = db
      .from('stock_movements as sm')
      .join('variations as v', 'sm.variation_id', 'v.id')
      .join('products as p', 'v.product_id', 'p.id')
      .where('sm.created_at', '>', endIso)
      .where('sm.created_at', '<=', nowIso)
      .whereNull('v.deleted_at')
      .whereNull('p.deleted_at')

    if (activeWarehouseIds && activeWarehouseIds.length > 0) {
      movementsSinceEndQuery = movementsSinceEndQuery.whereIn('sm.warehouse_id', activeWarehouseIds)
    }
    applyVariationFilters(movementsSinceEndQuery)

    const netChangeSinceEndResult = await movementsSinceEndQuery
      .select(db.raw('COALESCE(SUM(sm.quantity), 0) as "netChange"'))
      .first()

    const netChangeSinceEnd = Number(netChangeSinceEndResult?.netChange || 0)
    const endingStock = Math.max(0, currentGood - netChangeSinceEnd)

    // 5. Damaged & Discrepancy Items within period
    let discrepancyQuery = db
      .from('discrepancy_report_items as dri')
      .join('discrepancy_reports as dr', 'dri.discrepancy_report_id', 'dr.id')
      .join('variations as v', 'dri.variation_id', 'v.id')
      .join('products as p', 'v.product_id', 'p.id')
      .where('dr.created_at', '>=', startIso)
      .where('dr.created_at', '<=', endIso)
      .whereNull('v.deleted_at')
      .whereNull('p.deleted_at')

    if (activeWarehouseIds && activeWarehouseIds.length > 0) {
      discrepancyQuery = discrepancyQuery.whereIn('dr.warehouse_id', activeWarehouseIds)
    }
    applyVariationFilters(discrepancyQuery)

    const discrepancyResult = await discrepancyQuery
      .select(
        db.raw('COALESCE(SUM(dri.damaged + dri.semi_damaged), 0) as "totalDamaged"'),
        db.raw(
          'COALESCE(SUM((dri.damaged + dri.semi_damaged) * COALESCE(v.buying_price, 0)), 0) as "damagedLossValue"'
        )
      )
      .first()

    const damaged = Number(discrepancyResult?.totalDamaged || 0)
    const damagedLossValue = Number(discrepancyResult?.damagedLossValue || 0)

    // 6. Damage Reason Breakdown
    let damageReasonQuery = db
      .from('discrepancy_report_items as dri')
      .join('discrepancy_reports as dr', 'dri.discrepancy_report_id', 'dr.id')
      .join('variations as v', 'dri.variation_id', 'v.id')
      .join('products as p', 'v.product_id', 'p.id')
      .where('dr.created_at', '>=', startIso)
      .where('dr.created_at', '<=', endIso)
      .whereNull('v.deleted_at')
      .whereNull('p.deleted_at')

    if (activeWarehouseIds && activeWarehouseIds.length > 0) {
      damageReasonQuery = damageReasonQuery.whereIn('dr.warehouse_id', activeWarehouseIds)
    }
    applyVariationFilters(damageReasonQuery)

    const damageReasonRows = await damageReasonQuery
      .groupBy('dr.reason')
      .select(
        'dr.reason',
        db.raw('COALESCE(SUM(dri.damaged + dri.semi_damaged), 0) as "quantity"'),
        db.raw(
          'COALESCE(SUM((dri.damaged + dri.semi_damaged) * COALESCE(v.buying_price, 0)), 0) as "estimatedLoss"'
        )
      )

    const damageBreakdown: DamageBreakdownItem[] = damageReasonRows.map((r) => {
      const rawReason = String(r.reason || 'OTHER')
      const label = rawReason
        .replace(/_/g, ' ')
        .toLowerCase()
        .replace(/\b\w/g, (c) => c.toUpperCase())

      return {
        reason: rawReason,
        label,
        quantity: Number(r.quantity || 0),
        estimatedLoss: Number(r.estimatedLoss || 0),
      }
    })

    // 7. Released COGS (Cost of Goods Sold in period)
    let releasedCogsQuery = db
      .from('stock_movements as sm')
      .join('variations as v', 'sm.variation_id', 'v.id')
      .join('products as p', 'v.product_id', 'p.id')
      .where('sm.created_at', '>=', startIso)
      .where('sm.created_at', '<=', endIso)
      .where('sm.transaction_type', StockMovementTransaction.SALE)
      .whereNull('v.deleted_at')
      .whereNull('p.deleted_at')

    if (activeWarehouseIds && activeWarehouseIds.length > 0) {
      releasedCogsQuery = releasedCogsQuery.whereIn('sm.warehouse_id', activeWarehouseIds)
    }
    applyVariationFilters(releasedCogsQuery)

    const releasedCogsResult = await releasedCogsQuery
      .select(
        db.raw('COALESCE(SUM(ABS(sm.quantity) * COALESCE(v.buying_price, 0)), 0) as "releasedCogs"')
      )
      .first()

    const releasedGoodsCostValue = Number(releasedCogsResult?.releasedCogs || 0)

    // 8. Stock Status Distribution
    let statusDistQuery = db
      .from('warehouse_stocks as ws')
      .join('variations as v', 'ws.variation_id', 'v.id')
      .join('products as p', 'v.product_id', 'p.id')
      .whereNull('v.deleted_at')
      .whereNull('p.deleted_at')

    if (activeWarehouseIds && activeWarehouseIds.length > 0) {
      statusDistQuery = statusDistQuery.whereIn('ws.warehouse_id', activeWarehouseIds)
    }
    applyVariationFilters(statusDistQuery)

    const statusDistResult = await statusDistQuery
      .select(
        db.raw(
          'COUNT(CASE WHEN (ws.good + ws.semi_damaged + ws.damaged - ws.reserved) <= 0 THEN 1 END) as "outOfStock"'
        ),
        db.raw(
          'COUNT(CASE WHEN (ws.good + ws.semi_damaged + ws.damaged - ws.reserved) > 0 AND (ws.good + ws.semi_damaged + ws.damaged - ws.reserved) <= ws.critical_level THEN 1 END) as "critical"'
        ),
        db.raw(
          'COUNT(CASE WHEN (ws.good + ws.semi_damaged + ws.damaged - ws.reserved) > ws.critical_level AND (ws.good + ws.semi_damaged + ws.damaged - ws.reserved) <= ws.low_stock_level THEN 1 END) as "lowStock"'
        ),
        db.raw(
          'COUNT(CASE WHEN (ws.good + ws.semi_damaged + ws.damaged - ws.reserved) > ws.low_stock_level THEN 1 END) as "inStock"'
        )
      )
      .first()

    const stockStatusDistribution: StockStatusDistribution = {
      inStock: Number(statusDistResult?.inStock || 0),
      lowStock: Number(statusDistResult?.lowStock || 0),
      critical: Number(statusDistResult?.critical || 0),
      outOfStock: Number(statusDistResult?.outOfStock || 0),
    }

    const available = Math.max(0, endingStock - currentReserved)

    const kpis: InventoryReportKpis = {
      totalBeginningStock: beginningStock,
      totalInflow: inflow,
      totalReleased: released,
      totalTransfersIn: transfersIn,
      totalTransfersOut: transfersOut,
      totalReturns: returns,
      totalDamaged: damaged,
      totalAdjustments: adjustments,
      totalEndingStock: endingStock,
      totalReserved: currentReserved,
      totalAvailable: available,
    }

    const valuation: InventoryReportValuation = {
      totalStockCostValue,
      totalStockRetailValue,
      releasedGoodsCostValue,
      damagedLossValue,
    }

    return {
      period: {
        preset: presetName,
        startDate: start.toISO()!,
        endDate: end.toISO()!,
        generatedAt: DateTime.now().toISO()!,
      },
      warehouse: {
        id: warehouseId,
        name: warehouseName,
      },
      kpis,
      valuation,
      damageBreakdown,
      stockStatusDistribution,
    }
  }

  /**
   * Fetches the itemized inventory ledger with per-SKU starting stock, inflows, outflows, returns, damages, and ending balances.
   */
  public async getLedger(
    params: InventoryReportParams,
    user: User,
    options?: { disablePagination?: boolean }
  ): Promise<InventoryLedgerResponse> {
    const { start, end } = this.resolveTimeframe(params.preset, params.startDate, params.endDate)
    const { activeWarehouseIds } = await this.resolveWarehouseScope(params.warehouseId, user)

    const startIso = start.toSQL()!
    const endIso = end.toSQL()!
    const nowIso = DateTime.now().toSQL()!

    // Base query selecting all active variations with their product, category, and stocks
    let query = db
      .from('variations as v')
      .join('products as p', 'v.product_id', 'p.id')
      .leftJoin('categories as c', 'p.category_id', 'c.id')
      .leftJoin('sub_categories as sc', 'p.sub_category_id', 'sc.id')
      .leftJoin('warehouse_stocks as ws', function () {
        this.on('ws.variation_id', '=', 'v.id')
        if (activeWarehouseIds && activeWarehouseIds.length > 0) {
          this.onIn('ws.warehouse_id', activeWarehouseIds)
        }
      })
      .joinRaw(
        'LEFT JOIN warehouse_prices as wp ON wp.variation_id = ws.variation_id AND wp.warehouse_id = ws.warehouse_id'
      )
      .whereNull('v.deleted_at')
      .whereNull('p.deleted_at')

    if (params.categoryId) {
      query = query.where('p.category_id', params.categoryId)
    }

    if (params.subCategoryId) {
      query = query.where('p.sub_category_id', params.subCategoryId)
    }

    if (params.search) {
      const searchTerm = `%${params.search.trim().toLowerCase()}%`
      query = query.where((builder) => {
        builder
          .whereRaw('LOWER(v.name) LIKE ?', [searchTerm])
          .orWhereRaw('LOWER(v.sku) LIKE ?', [searchTerm])
          .orWhereRaw('LOWER(p.name) LIKE ?', [searchTerm])
      })
    }

    // Aggregate movements per variation:
    // 1. Period Movements [start, end]
    // 2. Net change since start [start, now] to derive beginning stock
    // 3. Net change since end [end, now] to derive ending stock
    const whFilterMovements =
      activeWarehouseIds && activeWarehouseIds.length > 0
        ? `AND sm.warehouse_id IN (${activeWarehouseIds.map((id) => `'${id}'`).join(',')})`
        : ''

    const whFilterDamages =
      activeWarehouseIds && activeWarehouseIds.length > 0
        ? `AND dr.warehouse_id IN (${activeWarehouseIds.map((id) => `'${id}'`).join(',')})`
        : ''

    query = query
      .joinRaw(
        `LEFT JOIN (
          SELECT sm.variation_id,
            COALESCE(SUM(CASE WHEN sm.transaction_type IN ('${StockMovementTransaction.PURCHASE}', '${StockMovementTransaction.INVENTORY_RECEIPT}') AND sm.quantity > 0 THEN sm.quantity ELSE 0 END), 0) as inflow,
            COALESCE(SUM(CASE WHEN sm.transaction_type = '${StockMovementTransaction.SALE}' THEN ABS(sm.quantity) ELSE 0 END), 0) as released,
            COALESCE(SUM(CASE WHEN sm.transaction_type = '${StockMovementTransaction.RETURN}' AND sm.quantity > 0 THEN sm.quantity ELSE 0 END), 0) as returns,
            COALESCE(SUM(CASE WHEN sm.transaction_type = '${StockMovementTransaction.ADJUSTMENT}' THEN sm.quantity ELSE 0 END), 0) as adjustments
          FROM stock_movements as sm
          WHERE sm.created_at >= '${startIso}' AND sm.created_at <= '${endIso}' ${whFilterMovements}
          GROUP BY sm.variation_id
        ) as pm ON pm.variation_id = v.id`
      )
      .joinRaw(
        `LEFT JOIN (
          SELECT sm.variation_id,
            COALESCE(SUM(sm.quantity), 0) as net_change_since_start
          FROM stock_movements as sm
          WHERE sm.created_at >= '${startIso}' AND sm.created_at <= '${nowIso}' ${whFilterMovements}
          GROUP BY sm.variation_id
        ) as ncs ON ncs.variation_id = v.id`
      )
      .joinRaw(
        `LEFT JOIN (
          SELECT sm.variation_id,
            COALESCE(SUM(sm.quantity), 0) as net_change_since_end
          FROM stock_movements as sm
          WHERE sm.created_at > '${endIso}' AND sm.created_at <= '${nowIso}' ${whFilterMovements}
          GROUP BY sm.variation_id
        ) as nce ON nce.variation_id = v.id`
      )
      .joinRaw(
        `LEFT JOIN (
          SELECT dri.variation_id,
            COALESCE(SUM(dri.damaged + dri.semi_damaged), 0) as damaged
          FROM discrepancy_report_items as dri
          JOIN discrepancy_reports as dr ON dri.discrepancy_report_id = dr.id
          WHERE dr.created_at >= '${startIso}' AND dr.created_at <= '${endIso}' ${whFilterDamages}
          GROUP BY dri.variation_id
        ) as dmg ON dmg.variation_id = v.id`
      )

    // Count total unique items
    const countQuery = query.clone().clearSelect().countDistinct('v.id as total')
    const countRes = await countQuery.first()
    const total = Number(countRes?.total || 0)

    const page = params.page || 1
    const limit = params.limit || 50
    const totalPages = Math.ceil(total / limit) || 1

    const selectQuery = query
      .groupBy('v.id', 'v.sku', 'v.name', 'p.name', 'c.name', 'sc.name', 'v.buying_price')
      .select(
        'v.id as variationId',
        'v.sku',
        'p.name as productName',
        'v.name as variationName',
        'c.name as categoryName',
        'sc.name as subCategoryName',
        db.raw('COALESCE(MAX(wp.price), 0) as "price"'),
        'v.buying_price as buyingPrice',
        db.raw('COALESCE(SUM(ws.good), 0) as "currentGood"'),
        db.raw('COALESCE(SUM(ws.reserved), 0) as "reserved"'),
        db.raw('COALESCE(SUM(ws.low_stock_level), 0) as "lowStockLevel"'),
        db.raw('COALESCE(SUM(ws.critical_level), 0) as "criticalLevel"'),
        db.raw('COALESCE(MAX(pm.inflow), 0) as "inflow"'),
        db.raw('COALESCE(MAX(pm.released), 0) as "released"'),
        db.raw('COALESCE(MAX(pm.returns), 0) as "returns"'),
        db.raw('COALESCE(MAX(pm.adjustments), 0) as "adjustments"'),
        db.raw('COALESCE(MAX(dmg.damaged), 0) as "damaged"'),
        db.raw('COALESCE(MAX(ncs.net_change_since_start), 0) as "netChangeSinceStart"'),
        db.raw('COALESCE(MAX(nce.net_change_since_end), 0) as "netChangeSinceEnd"')
      )
      .orderBy('v.id', 'asc')

    if (!options?.disablePagination) {
      selectQuery.offset((page - 1) * limit).limit(limit)
    }

    const rows = await selectQuery

    const data: InventoryLedgerItem[] = rows.map((r: any) => {
      const currentGood = Number(r.currentGood || 0)
      const reserved = Number(r.reserved || 0)
      const inflowVal = Number(r.inflow || 0)
      const releasedVal = Number(r.released || 0)
      const returnsVal = Number(r.returns || 0)
      const adjustmentsVal = Number(r.adjustments || 0)
      const damagedVal = Number(r.damaged || 0)
      const netChangeStart = Number(r.netChangeSinceStart || 0)
      const netChangeEnd = Number(r.netChangeSinceEnd || 0)
      const lowStockLevel = Number(r.lowStockLevel || 0)
      const criticalLevel = Number(r.criticalLevel || 0)

      const beginningStock = Math.max(0, currentGood - netChangeStart)
      const endingStock = Math.max(0, currentGood - netChangeEnd)
      const available = Math.max(0, endingStock - reserved)

      let status = InventoryStatus.IN_STOCK
      if (available <= 0) {
        status = InventoryStatus.OUT_OF_STOCK
      } else if (available <= criticalLevel) {
        status = InventoryStatus.CRITICAL
      } else if (available <= lowStockLevel) {
        status = InventoryStatus.LOW_STOCK
      }

      return {
        variationId: Number(r.variationId),
        sku: String(r.sku || ''),
        productName: String(r.productName || ''),
        variationName: String(r.variationName || ''),
        categoryName: String(r.categoryName || 'Uncategorized'),
        subCategoryName: r.subCategoryName ? String(r.subCategoryName) : null,
        price: Number(r.price || 0),
        buyingPrice: r.buyingPrice !== null ? Number(r.buyingPrice) : null,
        beginningStock,
        inflow: inflowVal,
        released: releasedVal,
        returns: returnsVal,
        damaged: damagedVal,
        adjustments: adjustmentsVal,
        endingStock,
        reserved,
        available,
        status,
      }
    })

    // Compute totals for this result set
    const totals: InventoryReportKpis = data.reduce(
      (acc, item) => {
        acc.totalBeginningStock += item.beginningStock
        acc.totalInflow += item.inflow
        acc.totalReleased += item.released
        acc.totalReturns += item.returns
        acc.totalDamaged += item.damaged
        acc.totalAdjustments += item.adjustments
        acc.totalEndingStock += item.endingStock
        acc.totalReserved += item.reserved
        acc.totalAvailable += item.available
        return acc
      },
      {
        totalBeginningStock: 0,
        totalInflow: 0,
        totalReleased: 0,
        totalTransfersIn: 0,
        totalTransfersOut: 0,
        totalReturns: 0,
        totalDamaged: 0,
        totalAdjustments: 0,
        totalEndingStock: 0,
        totalReserved: 0,
        totalAvailable: 0,
      }
    )

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages,
      },
      totals,
    }
  }

  /**
   * Generates a printable A4 Landscape PDF buffer using Puppeteer and server-side HTML rendering.
   */
  public async generatePdfReport(
    params: InventoryReportParams,
    user: User
  ): Promise<{ pdfBuffer: Buffer; fileName: string }> {
    logger.info('Generating inventory report PDF with params: %o', params)

    const summary = await this.getSummary(params, user)
    const ledger = await this.getLedger(params, user, { disablePagination: true })

    const actorFullName =
      `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email || 'Pentacore Staff'
    const actorRole = (user as any).role?.name || 'Authorized Staff'

    const companyNameSetting = await BrandSetting.findBy('key', 'company_name')
    const companyName = (companyNameSetting?.value as string) || 'Pentacore'

    let logoDataUri: string | undefined
    try {
      const storeLogoSetting =
        (await BrandSetting.findBy('key', 'store_logo')) ||
        (await BrandSetting.findBy('key', 'logo')) ||
        (await BrandSetting.findBy('key', 'portal_logo'))
      const storeLogoVal = storeLogoSetting?.value as any
      const logoUrl = typeof storeLogoVal === 'string' ? storeLogoVal : storeLogoVal?.url
      if (logoUrl) {
        const cleanPath = logoUrl.startsWith('/') ? logoUrl.slice(1) : logoUrl
        const diskCandidates = [
          cleanPath,
          join(process.cwd(), cleanPath),
          join(process.cwd(), 'public', cleanPath),
          join(process.cwd(), '..', '..', cleanPath),
        ]
        const found = diskCandidates.find((c) => existsSync(c))
        if (found) {
          logoDataUri = `data:image/png;base64,${readFileSync(found).toString('base64')}`
        }
      }
    } catch (err) {
      logger.warn('Failed to resolve custom store logo for PDF: %O', err)
    }

    let supervisorData: { fullName: string; roleName?: string } | undefined
    if (params.supervisorId) {
      try {
        const supervisorUser = await User.find(params.supervisorId)
        if (supervisorUser) {
          const supFullName =
            `${supervisorUser.firstName || ''} ${supervisorUser.lastName || ''}`.trim() ||
            supervisorUser.email ||
            'Warehouse Supervisor'
          supervisorData = {
            fullName: supFullName,
            roleName: 'Warehouse Supervisor',
          }
        }
      } catch (err) {
        logger.warn('Failed to load supervisor for inventory report PDF: %O', err)
      }
    }

    const templateData: InventoryReportTemplateData = {
      companyName,
      logoDataUri,
      pageSize: 'A4 Landscape',
      period: summary.period,
      warehouse: summary.warehouse,
      kpis: ledger.totals,
      valuation: summary.valuation,
      damageBreakdown: summary.damageBreakdown,
      ledgerItems: ledger.data,
      actor: {
        fullName: actorFullName,
        roleName: actorRole,
      },
      supervisor: supervisorData,
    }

    const htmlContent = generateInventoryReportHtml(templateData)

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

      const timestamp = DateTime.now().toFormat('yyyyMMdd_HHmmss')
      const presetSuffix = params.preset && params.preset !== 'custom' ? `_${params.preset}` : ''
      const fileName = `inventory_report${presetSuffix}_${timestamp}.pdf`

      logger.info('Successfully compiled inventory report PDF (%s bytes)', pdfUint8Array.length)

      return {
        pdfBuffer: Buffer.from(pdfUint8Array),
        fileName,
      }
    } finally {
      await browser.close()
    }
  }

  /**
   * Generates a CSV stream of the itemized inventory ledger.
   */
  public async exportCsv(
    params: InventoryReportParams,
    user: User
  ): Promise<{ csvContent: string; fileName: string }> {
    const ledger = await this.getLedger(params, user, { disablePagination: true })

    const headers = [
      'SKU',
      'Product Name',
      'Variation Name',
      'Category',
      'Sub Category',
      'Retail Price (PHP)',
      'Beginning Stock',
      'Inbound (+)',
      'Released (-)',
      'Returns (+)',
      'Damaged (-)',
      'Adjustments (+/-)',
      'Ending Stock',
      'Reserved (For Releasing)',
      'Available for Sale',
      'Status',
    ]

    const csvRows = [headers.join(',')]

    for (const item of ledger.data) {
      const row = [
        `"${item.sku.replace(/"/g, '""')}"`,
        `"${item.productName.replace(/"/g, '""')}"`,
        `"${item.variationName.replace(/"/g, '""')}"`,
        `"${item.categoryName.replace(/"/g, '""')}"`,
        `"${(item.subCategoryName || '').replace(/"/g, '""')}"`,
        item.price.toFixed(2),
        item.beginningStock,
        item.inflow,
        item.released,
        item.returns,
        item.damaged,
        item.adjustments,
        item.endingStock,
        item.reserved,
        item.available,
        `"${item.status}"`,
      ]
      csvRows.push(row.join(','))
    }

    const timestamp = DateTime.now().toFormat('yyyyMMdd_HHmmss')
    const presetSuffix = params.preset && params.preset !== 'custom' ? `_${params.preset}` : ''
    const fileName = `inventory_ledger${presetSuffix}_${timestamp}.csv`

    return {
      csvContent: csvRows.join('\r\n'),
      fileName,
    }
  }
}
