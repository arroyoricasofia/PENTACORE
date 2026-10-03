import { inject } from '@adonisjs/core'
import { DateTime } from 'luxon'
import puppeteer from 'puppeteer'
import logger from '@adonisjs/core/services/logger'
import { Exception } from '@adonisjs/core/exceptions'
import {
  type StockMovementReportSummaryResponse,
  type StockMovementLedgerResponse,
  type StockMovementLedgerItem,
  type StockMovementReportTotals,
  type StockMovementTypeBreakdownItem,
  type InventoryReportTimeframePreset,
  WarehouseScope,
  StockMovementTransaction,
} from '@pentacore/models'
import { type StockMovementReportParams } from '@pentacore/validators'
import User from '#models/user'
import Warehouse from '#models/warehouse'
import BrandSetting from '#models/brand_setting'
import StockMovement from '#models/stock_movement'
import CustomerOrder from '#models/customer_order'
import PurchaseOrder from '#models/purchase_order'
import TransferOrder from '#models/transfer_order'
import InventoryOrder from '#models/inventory_order'
import Adjustment from '#models/adjustment'
import DiscrepancyReport from '#models/discrepancy_report'
import RefundRequest from '#models/refund_request'
import db from '@adonisjs/lucid/services/db'
import {
  generateInventoryMovementReportHtml,
  formatReferenceIdentifier,
  type InventoryMovementReportTemplateData,
} from '#templates/inventory_movement_report_template'
import { resolveBrandLogoDataUri } from '#helpers/brand_logo_resolver'

@inject()
export class InventoryMovementReportsService {
  /**
   * Normalizes reporting timeframe into start and end DateTime instances.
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
      const yesterday = now.minus({ days: 1 })
      return {
        start: yesterday.startOf('day'),
        end: yesterday.endOf('day'),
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

    if (preset === 'this_month') {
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
   * Resolves warehouse scope based on user permissions and query parameters.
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
   * Builds the base Knex/Lucid query for stock movements with all filters.
   */
  private buildMovementsQuery(
    params: StockMovementReportParams,
    start: DateTime,
    end: DateTime,
    activeWarehouseIds: string[] | null
  ) {
    const query = StockMovement.query()
      .select('stock_movements.*')
      .join('variations', 'variations.id', 'stock_movements.variation_id')
      .join('products', 'products.id', 'variations.product_id')
      .join('warehouses', 'warehouses.id', 'stock_movements.warehouse_id')
      .preload('variation', (q) => {
        q.select('id', 'name', 'sku', 'product_id').preload('product', (pq) =>
          pq.select('id', 'name', 'category_id', 'sub_category_id').preload('category')
        )
      })
      .preload('warehouse', (q) => q.select('id', 'name'))
      .where('stock_movements.created_at', '>=', start.toSQL()!)
      .where('stock_movements.created_at', '<=', end.toSQL()!)
      .orderBy('stock_movements.created_at', 'desc')

    if (activeWarehouseIds && activeWarehouseIds.length > 0) {
      query.whereIn('stock_movements.warehouse_id', activeWarehouseIds)
    }

    if (params.transactionType) {
      query.where('stock_movements.transaction_type', params.transactionType)
    }

    if (params.categoryId) {
      query.where('products.category_id', params.categoryId)
    }

    if (params.subCategoryId) {
      query.where('products.sub_category_id', params.subCategoryId)
    }

    if (params.search && params.search.trim()) {
      const trimmed = params.search.trim()
      const term = `%${trimmed}%`
      const ordMatch = trimmed.match(/^ORD-0*(\d+)$/i)
      const isDigits = /^\d+$/.test(trimmed)
      const trackingNum = ordMatch
        ? Number.parseInt(ordMatch[1], 10)
        : isDigits
          ? Number.parseInt(trimmed, 10)
          : null

      query.where((b) => {
        b.whereILike('variations.sku', term)
          .orWhereILike('variations.name', term)
          .orWhereILike('products.name', term)
          .orWhereILike('stock_movements.reference_id', term)

        if (trackingNum !== null) {
          b.orWhereIn('stock_movements.reference_id', (sub) => {
            sub.from('customer_orders').select('id').where('tracking_id_number', trackingNum)
          })
        }

        b.orWhereIn('stock_movements.reference_id', (sub) => {
          sub
            .from('inventory_orders')
            .join('purchase_orders', 'purchase_orders.inventory_order_id', 'inventory_orders.id')
            .select(db.raw('purchase_orders.id::text'))
            .whereILike('inventory_orders.name', term)
        })

        b.orWhereIn('stock_movements.reference_id', (sub) => {
          sub
            .from('inventory_orders')
            .join('transfer_orders', 'transfer_orders.inventory_order_id', 'inventory_orders.id')
            .select(db.raw('transfer_orders.id::text'))
            .whereILike('inventory_orders.name', term)
        })

        b.orWhereIn('stock_movements.reference_id', (sub) => {
          sub.from('adjustments').select('adjustments.id').whereILike('adjustments.name', term)
        })
      })
    }

    return query
  }

  /**
   * Fetches summary totals and transaction type breakdown for stock movements.
   */
  public async getSummary(
    params: StockMovementReportParams,
    user: User
  ): Promise<StockMovementReportSummaryResponse> {
    const { start, end, presetName } = this.resolveTimeframe(
      params.preset,
      params.startDate,
      params.endDate
    )
    const { activeWarehouseIds, warehouseId, warehouseName } = await this.resolveWarehouseScope(
      params.warehouseId,
      user
    )

    const rawQuery = StockMovement.query()
      .join('variations', 'variations.id', 'stock_movements.variation_id')
      .join('products', 'products.id', 'variations.product_id')
      .where('stock_movements.created_at', '>=', start.toSQL()!)
      .where('stock_movements.created_at', '<=', end.toSQL()!)

    if (activeWarehouseIds && activeWarehouseIds.length > 0) {
      rawQuery.whereIn('stock_movements.warehouse_id', activeWarehouseIds)
    }
    if (params.transactionType) {
      rawQuery.where('stock_movements.transaction_type', params.transactionType)
    }
    if (params.categoryId) {
      rawQuery.where('products.category_id', params.categoryId)
    }
    if (params.subCategoryId) {
      rawQuery.where('products.sub_category_id', params.subCategoryId)
    }
    if (params.search && params.search.trim()) {
      const trimmed = params.search.trim()
      const term = `%${trimmed}%`
      const ordMatch = trimmed.match(/^ORD-0*(\d+)$/i)
      const isDigits = /^\d+$/.test(trimmed)
      const trackingNum = ordMatch
        ? Number.parseInt(ordMatch[1], 10)
        : isDigits
          ? Number.parseInt(trimmed, 10)
          : null

      rawQuery.where((b) => {
        b.whereILike('variations.sku', term)
          .orWhereILike('variations.name', term)
          .orWhereILike('products.name', term)
          .orWhereILike('stock_movements.reference_id', term)

        if (trackingNum !== null) {
          b.orWhereIn('stock_movements.reference_id', (sub) => {
            sub.from('customer_orders').select('id').where('tracking_id_number', trackingNum)
          })
        }

        b.orWhereIn('stock_movements.reference_id', (sub) => {
          sub
            .from('inventory_orders')
            .join('purchase_orders', 'purchase_orders.inventory_order_id', 'inventory_orders.id')
            .select(db.raw('purchase_orders.id::text'))
            .whereILike('inventory_orders.name', term)
        })

        b.orWhereIn('stock_movements.reference_id', (sub) => {
          sub
            .from('inventory_orders')
            .join('transfer_orders', 'transfer_orders.inventory_order_id', 'inventory_orders.id')
            .select(db.raw('transfer_orders.id::text'))
            .whereILike('inventory_orders.name', term)
        })

        b.orWhereIn('stock_movements.reference_id', (sub) => {
          sub.from('adjustments').select('adjustments.id').whereILike('adjustments.name', term)
        })
      })
    }

    const rows = await rawQuery
      .leftJoin('categories', 'categories.id', 'products.category_id')
      .select(
        'stock_movements.transaction_type',
        'stock_movements.quantity',
        'products.category_id as category_id',
        'categories.name as category_name'
      )

    let totalMovements = rows.length
    let totalInbound = 0
    let totalOutbound = 0
    let totalReturns = 0
    let totalTransfersIn = 0
    let totalTransfersOut = 0
    let totalAdjustments = 0

    const typeBreakdownMap = new Map<
      StockMovementTransaction,
      { count: number; totalQuantity: number }
    >()

    for (const type of Object.values(StockMovementTransaction)) {
      typeBreakdownMap.set(type, { count: 0, totalQuantity: 0 })
    }

    const categoryMap = new Map<
      string,
      {
        categoryId: number | null
        categoryName: string
        movementCount: number
        inboundUnits: number
        outboundUnits: number
      }
    >()

    for (const r of rows) {
      const type = (r.transactionType || (r as any).transaction_type) as StockMovementTransaction
      const qty = Number(r.quantity ?? (r as any).quantity ?? 0)

      const entry = typeBreakdownMap.get(type) || { count: 0, totalQuantity: 0 }
      entry.count += 1
      entry.totalQuantity += qty
      typeBreakdownMap.set(type, entry)

      const rawCatId = (r as any).category_id ?? (r as any).categoryId ?? null
      const catId = rawCatId !== null && rawCatId !== undefined ? Number(rawCatId) : null
      const catKey = catId !== null ? String(catId) : '__uncategorized__'
      const catName =
        (r as any).category_name ||
        (r as any).categoryName ||
        (catId !== null ? `Category ${catId}` : 'Uncategorized')

      if (!categoryMap.has(catKey)) {
        categoryMap.set(catKey, {
          categoryId: catId,
          categoryName: catName,
          movementCount: 0,
          inboundUnits: 0,
          outboundUnits: 0,
        })
      }

      const catEntry = categoryMap.get(catKey)!
      catEntry.movementCount += 1

      if (
        type === StockMovementTransaction.PURCHASE ||
        type === StockMovementTransaction.INVENTORY_RECEIPT
      ) {
        if (qty > 0) {
          totalInbound += qty
          catEntry.inboundUnits += qty
        }
      } else if (type === StockMovementTransaction.SALE) {
        const out = Math.abs(qty)
        totalOutbound += out
        catEntry.outboundUnits += out
      } else if (type === StockMovementTransaction.RETURN) {
        if (qty > 0) {
          totalReturns += qty
          catEntry.inboundUnits += qty
        }
      } else if (type === StockMovementTransaction.TRANSFER) {
        if (qty > 0) {
          totalTransfersIn += qty
          catEntry.inboundUnits += qty
        } else {
          const out = Math.abs(qty)
          totalTransfersOut += out
          catEntry.outboundUnits += out
        }
      } else if (type === StockMovementTransaction.ADJUSTMENT) {
        totalAdjustments += qty
        if (qty > 0) {
          catEntry.inboundUnits += qty
        } else if (qty < 0) {
          catEntry.outboundUnits += Math.abs(qty)
        }
      }
    }

    const netMovementDelta =
      totalInbound -
      totalOutbound +
      totalReturns +
      (totalTransfersIn - totalTransfersOut) +
      totalAdjustments

    const totals: StockMovementReportTotals = {
      totalMovements,
      totalInbound,
      totalOutbound,
      totalReturns,
      totalTransfersIn,
      totalTransfersOut,
      totalAdjustments,
      netMovementDelta,
    }

    const breakdownByType: StockMovementTypeBreakdownItem[] = Array.from(
      typeBreakdownMap.entries()
    ).map(([transactionType, data]) => ({
      transactionType,
      label: transactionType.replace(/_/g, ' '),
      count: data.count,
      totalQuantity: data.totalQuantity,
    }))

    const categoryBreakdown = Array.from(categoryMap.values())
      .map((c) => ({
        categoryId: c.categoryId,
        categoryName: c.categoryName,
        movementCount: c.movementCount,
        inboundUnits: c.inboundUnits,
        outboundUnits: c.outboundUnits,
        netMovement: c.inboundUnits - c.outboundUnits,
      }))
      .sort((a, b) => {
        if (a.categoryId === null) return 1
        if (b.categoryId === null) return -1
        return a.categoryName.localeCompare(b.categoryName)
      })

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
      totals,
      breakdownByType,
      categoryBreakdown,
    }
  }

  /**
   * Resolves raw database primary keys (UUIDs or integer IDs) into user-facing human identifiers
   * (e.g., Sales Order ID 'ORD-000042', Purchase Order 'PO-2026-004', Transfer Order 'TO-20260911-155639', etc.)
   * for stock movement records before report compilation.
   */
  public async resolveReferenceIdentifiers(
    movements: StockMovement[]
  ): Promise<Map<number, string>> {
    const resolvedMap = new Map<number, string>()
    if (!movements || movements.length === 0) {
      return resolvedMap
    }

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    const digitsRegex = /^\d+$/

    const salesOrderUuids = new Set<string>()
    const purchaseOrderIntIds = new Set<number>()
    const purchaseOrderUuids = new Set<string>()
    const transferOrderIntIds = new Set<number>()
    const transferOrderUuids = new Set<string>()
    const returnOrderIntIds = new Set<number>()
    const returnOrderUuids = new Set<string>()
    const adjustmentUuids = new Set<string>()
    const discrepancyUuids = new Set<string>()
    const inventoryOrderUuids = new Set<string>()

    for (const sm of movements) {
      const refId = sm.referenceId?.trim()
      if (!refId) continue

      const refType = String(sm.referenceType || '').toUpperCase()
      const isUuid = uuidRegex.test(refId)
      const isDigits = digitsRegex.test(refId)

      if (refType.includes('SALES') || refType === 'SALESORDER') {
        if (isUuid) salesOrderUuids.add(refId)
      } else if (refType.includes('PURCHASE') || refType === 'PURCHASEORDER') {
        if (isDigits) purchaseOrderIntIds.add(Number.parseInt(refId, 10))
        else if (isUuid) purchaseOrderUuids.add(refId)
      } else if (refType.includes('TRANSFER') || refType === 'TRANSFERORDER') {
        if (isDigits) transferOrderIntIds.add(Number.parseInt(refId, 10))
        else if (isUuid) transferOrderUuids.add(refId)
      } else if (refType.includes('RETURN') || refType === 'RETURNORDER') {
        if (isDigits) returnOrderIntIds.add(Number.parseInt(refId, 10))
        else if (isUuid) returnOrderUuids.add(refId)
      } else if (refType.includes('ADJUSTMENT') || refType === 'STOCKADJUSTMENT') {
        if (isUuid) adjustmentUuids.add(refId)
      } else if (refType.includes('DISCREPANCY') || refType === 'DISCREPANCYREPORT') {
        if (isUuid) discrepancyUuids.add(refId)
      } else if (refType.includes('INVENTORY') || refType === 'INVENTORY_ORDER') {
        if (isUuid) inventoryOrderUuids.add(refId)
      }
    }

    const salesOrderMap = new Map<string, string>()
    const poIntMap = new Map<number, string>()
    const poUuidMap = new Map<string, string>()
    const toIntMap = new Map<number, string>()
    const toUuidMap = new Map<string, string>()
    const returnIntMap = new Map<number, string>()
    const returnUuidMap = new Map<string, string>()
    const adjMap = new Map<string, string>()
    const drMap = new Map<string, string>()
    const ioMap = new Map<string, string>()

    // 1. Sales Orders
    if (salesOrderUuids.size > 0) {
      try {
        const orders = await CustomerOrder.query()
          .whereIn('id', Array.from(salesOrderUuids))
          .select('id', 'trackingIdNumber')
        for (const o of orders) {
          const identifier =
            o.trackingIdNumber !== null
              ? `ORD-${String(o.trackingIdNumber).padStart(6, '0')}`
              : `ORD-${o.id.slice(0, 8).toUpperCase()}`
          salesOrderMap.set(o.id, identifier)
        }
      } catch (err) {
        logger.warn('Failed to resolve sales order identifiers: %O', err)
      }
    }

    // 2. Purchase Orders (Integer ID)
    if (purchaseOrderIntIds.size > 0) {
      try {
        const pos = await PurchaseOrder.query()
          .whereIn('id', Array.from(purchaseOrderIntIds))
          .preload('inventoryOrder', (q) => q.select('id', 'name'))
        for (const po of pos) {
          const identifier = po.inventoryOrder?.name || `PO-${String(po.id).padStart(6, '0')}`
          poIntMap.set(po.id, identifier)
        }
      } catch (err) {
        logger.warn('Failed to resolve purchase order integer identifiers: %O', err)
      }
    }

    // 2b. Purchase Orders (UUID of linked InventoryOrder)
    if (purchaseOrderUuids.size > 0) {
      try {
        const ios = await InventoryOrder.query()
          .whereIn('id', Array.from(purchaseOrderUuids))
          .select('id', 'name')
        for (const io of ios) {
          poUuidMap.set(io.id, io.name || `PO-${io.id.slice(0, 8).toUpperCase()}`)
        }
      } catch (err) {
        logger.warn('Failed to resolve purchase order UUID identifiers: %O', err)
      }
    }

    // 3. Transfer Orders (Integer ID)
    if (transferOrderIntIds.size > 0) {
      try {
        const tos = await TransferOrder.query()
          .whereIn('id', Array.from(transferOrderIntIds))
          .preload('inventoryOrder', (q) => q.select('id', 'name'))
        for (const to of tos) {
          const identifier = to.inventoryOrder?.name || `TO-${String(to.id).padStart(6, '0')}`
          toIntMap.set(to.id, identifier)
        }
      } catch (err) {
        logger.warn('Failed to resolve transfer order integer identifiers: %O', err)
      }
    }

    // 3b. Transfer Orders (UUID of linked InventoryOrder)
    if (transferOrderUuids.size > 0) {
      try {
        const ios = await InventoryOrder.query()
          .whereIn('id', Array.from(transferOrderUuids))
          .select('id', 'name')
        for (const io of ios) {
          toUuidMap.set(io.id, io.name || `TO-${io.id.slice(0, 8).toUpperCase()}`)
        }
      } catch (err) {
        logger.warn('Failed to resolve transfer order UUID identifiers: %O', err)
      }
    }

    // 4. Return Orders (Integer ID from RefundRequest)
    if (returnOrderIntIds.size > 0) {
      try {
        const rrs = await RefundRequest.query()
          .whereIn('id', Array.from(returnOrderIntIds))
          .preload('order', (q) => q.select('id', 'trackingIdNumber'))
        for (const rr of rrs) {
          const identifier =
            rr.order?.trackingIdNumber !== null
              ? `RET-ORD-${String(rr.order.trackingIdNumber).padStart(6, '0')}`
              : `RET-${String(rr.id).padStart(6, '0')}`
          returnIntMap.set(Number(rr.id), identifier)
        }
      } catch (err) {
        logger.warn('Failed to resolve return order refund request identifiers: %O', err)
      }
    }

    // 4b. Return Orders (UUID from InventoryOrder)
    if (returnOrderUuids.size > 0) {
      try {
        const ios = await InventoryOrder.query()
          .whereIn('id', Array.from(returnOrderUuids))
          .select('id', 'name')
        for (const io of ios) {
          returnUuidMap.set(io.id, io.name || `RET-${io.id.slice(0, 8).toUpperCase()}`)
        }
      } catch (err) {
        logger.warn('Failed to resolve return order UUID identifiers: %O', err)
      }
    }

    // 5. Stock Adjustments (UUID)
    if (adjustmentUuids.size > 0) {
      try {
        const adjs = await Adjustment.query()
          .whereIn('id', Array.from(adjustmentUuids))
          .select('id', 'name')
        for (const adj of adjs) {
          adjMap.set(adj.id, adj.name || `ADJ-${adj.id.slice(0, 8).toUpperCase()}`)
        }
      } catch (err) {
        logger.warn('Failed to resolve adjustment identifiers: %O', err)
      }
    }

    // 6. Discrepancy Reports (UUID)
    if (discrepancyUuids.size > 0) {
      try {
        const drs = await DiscrepancyReport.query()
          .whereIn('id', Array.from(discrepancyUuids))
          .preload('inventoryOrder', (q) => q.select('id', 'name'))
        for (const dr of drs) {
          const identifier = dr.inventoryOrder?.name
            ? `DR-${dr.inventoryOrder.name}`
            : `DR-${dr.id.slice(0, 8).toUpperCase()}`
          drMap.set(dr.id, identifier)
        }
      } catch (err) {
        logger.warn('Failed to resolve discrepancy report identifiers: %O', err)
      }
    }

    // 7. Inventory Orders (UUID)
    if (inventoryOrderUuids.size > 0) {
      try {
        const ios = await InventoryOrder.query()
          .whereIn('id', Array.from(inventoryOrderUuids))
          .select('id', 'name')
        for (const io of ios) {
          ioMap.set(io.id, io.name || `IO-${io.id.slice(0, 8).toUpperCase()}`)
        }
      } catch (err) {
        logger.warn('Failed to resolve inventory order identifiers: %O', err)
      }
    }

    // Assign mapped identifiers to each movement record
    for (const sm of movements) {
      const refId = sm.referenceId?.trim()
      if (!refId) {
        resolvedMap.set(sm.id, '—')
        continue
      }

      const refType = String(sm.referenceType || '').toUpperCase()
      const isDigits = digitsRegex.test(refId)
      const numId = isDigits ? Number.parseInt(refId, 10) : null

      let resolved: string | undefined

      if (refType.includes('SALES') || refType === 'SALESORDER') {
        resolved = salesOrderMap.get(refId)
      } else if (refType.includes('PURCHASE') || refType === 'PURCHASEORDER') {
        resolved = numId !== null ? poIntMap.get(numId) : poUuidMap.get(refId)
      } else if (refType.includes('TRANSFER') || refType === 'TRANSFERORDER') {
        resolved = numId !== null ? toIntMap.get(numId) : toUuidMap.get(refId)
      } else if (refType.includes('RETURN') || refType === 'RETURNORDER') {
        resolved = numId !== null ? returnIntMap.get(numId) : returnUuidMap.get(refId)
      } else if (refType.includes('ADJUSTMENT') || refType === 'STOCKADJUSTMENT') {
        resolved = adjMap.get(refId)
      } else if (refType.includes('DISCREPANCY') || refType === 'DISCREPANCYREPORT') {
        resolved = drMap.get(refId)
      } else if (refType.includes('INVENTORY') || refType === 'INVENTORY_ORDER') {
        resolved = ioMap.get(refId)
      }

      // If lookup didn't match (e.g. mock test data or already formatted identifier or deleted row),
      // pass through formatReferenceIdentifier to guarantee no bare primary keys
      if (!resolved) {
        resolved = formatReferenceIdentifier(sm.referenceType, refId)
      }

      resolvedMap.set(sm.id, resolved)
    }

    return resolvedMap
  }

  /**
   * Fetches paginated or unpaginated movement ledger records.
   */
  public async getMovements(
    params: StockMovementReportParams,
    user: User,
    options?: { disablePagination?: boolean }
  ): Promise<StockMovementLedgerResponse> {
    const { start, end } = this.resolveTimeframe(params.preset, params.startDate, params.endDate)
    const { activeWarehouseIds } = await this.resolveWarehouseScope(params.warehouseId, user)

    const summary = await this.getSummary(params, user)
    const query = this.buildMovementsQuery(params, start, end, activeWarehouseIds)

    let rows: StockMovement[] = []
    let total = 0
    let page = params.page || 1
    let limit = params.limit || 50
    let totalPages = 1

    if (options?.disablePagination) {
      rows = await query
      total = rows.length
      totalPages = 1
    } else {
      const paginated = await query.paginate(page, limit)
      rows = paginated.all()
      total = paginated.total
      totalPages = paginated.lastPage
    }

    const resolvedReferenceMap = await this.resolveReferenceIdentifiers(rows)

    const data: StockMovementLedgerItem[] = rows.map((sm) => {
      const p = sm.variation?.product
      const resolvedRefId =
        resolvedReferenceMap.get(sm.id) ||
        formatReferenceIdentifier(sm.referenceType, sm.referenceId)
      return {
        id: sm.id,
        createdAt: sm.createdAt ? sm.createdAt.toISO()! : '',
        variationId: sm.variationId,
        sku: sm.variation?.sku || '',
        productName: p?.name || 'Unknown Product',
        variationName: sm.variation?.name || null,
        categoryName: (p as any)?.category?.name || null,
        warehouseId: sm.warehouseId,
        warehouseName: sm.warehouse?.name || 'Warehouse',
        transactionType: sm.transactionType,
        referenceType: sm.referenceType,
        referenceId: resolvedRefId,
        previousQuantity: sm.previousQuantity,
        quantity: sm.quantity,
        newQuantity: sm.newQuantity,
      }
    })

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages,
      },
      totals: summary.totals,
    }
  }

  /**
   * Generates a printable A4 Landscape PDF buffer for the stock movement report.
   */
  public async generatePdfReport(
    params: StockMovementReportParams,
    user: User
  ): Promise<{ pdfBuffer: Buffer; fileName: string }> {
    logger.info('Generating stock movement report PDF with params: %o', params)

    const summary = await this.getSummary(params, user)
    const ledger = await this.getMovements(params, user, { disablePagination: true })

    const actorFullName =
      `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email || 'Pentacore Staff'
    const actorRole = (user as any).role?.name || 'Authorized Staff'

    const companyNameSetting = await BrandSetting.findBy('key', 'company_name')
    const companyName = (companyNameSetting?.value as string) || 'Pentacore'

    const logoDataUri = await resolveBrandLogoDataUri()

    let transactionTypeScope = 'All Movement Types'
    if (params.transactionType) {
      transactionTypeScope = params.transactionType.replace(/_/g, ' ')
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
        logger.warn('Failed to load supervisor for movement report PDF: %O', err)
      }
    }

    const templateData: InventoryMovementReportTemplateData = {
      companyName,
      logoDataUri,
      pageSize: 'A4 Landscape',
      period: summary.period,
      warehouse: summary.warehouse,
      transactionTypeScope,
      totals: summary.totals,
      items: ledger.data,
      actor: {
        fullName: actorFullName,
        roleName: actorRole,
      },
      supervisor: supervisorData,
    }

    const htmlContent = generateInventoryMovementReportHtml(templateData)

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
      const fileName = `inventory_movements${presetSuffix}_${timestamp}.pdf`

      logger.info('Successfully compiled movement report PDF (%s bytes)', pdfUint8Array.length)

      return {
        pdfBuffer: Buffer.from(pdfUint8Array),
        fileName,
      }
    } finally {
      await browser.close()
    }
  }

  /**
   * Generates a CSV stream of stock movements.
   */
  public async exportCsv(
    params: StockMovementReportParams,
    user: User
  ): Promise<{ csvContent: string; fileName: string }> {
    const movements = await this.getMovements(params, user, { disablePagination: true })

    const headers = [
      'Timestamp',
      'SKU',
      'Product Name',
      'Variation Name',
      'Category',
      'Warehouse',
      'Transaction Type',
      'Reference Type',
      'Reference ID',
      'Previous Quantity',
      'Quantity Change',
      'New Quantity',
    ]

    const csvRows = [headers.join(',')]

    for (const item of movements.data) {
      const row = [
        `"${item.createdAt}"`,
        `"${item.sku.replace(/"/g, '""')}"`,
        `"${item.productName.replace(/"/g, '""')}"`,
        `"${(item.variationName || '').replace(/"/g, '""')}"`,
        `"${(item.categoryName || '').replace(/"/g, '""')}"`,
        `"${item.warehouseName.replace(/"/g, '""')}"`,
        `"${item.transactionType}"`,
        `"${item.referenceType}"`,
        `"${item.referenceId.replace(/"/g, '""')}"`,
        item.previousQuantity,
        item.quantity,
        item.newQuantity,
      ]
      csvRows.push(row.join(','))
    }

    const timestamp = DateTime.now().toFormat('yyyyMMdd_HHmmss')
    const presetSuffix = params.preset && params.preset !== 'custom' ? `_${params.preset}` : ''
    const fileName = `inventory_movements${presetSuffix}_${timestamp}.csv`

    return {
      csvContent: csvRows.join('\n'),
      fileName,
    }
  }
}
