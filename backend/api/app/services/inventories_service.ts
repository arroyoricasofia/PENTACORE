import logger from '@adonisjs/core/services/logger'
import { DateTime } from 'luxon'
import {
  InventoryIndexRequest,
  InventoryUpdateThresholdRequest,
  StockMovementIndexRequest,
} from '@pentacore/validators'
import { inject } from '@adonisjs/core'
import InventorySnapshotService from '#services/inventory_snapshot_service'
import WarehouseStock from '#models/warehouse_stock'
import StockMovement from '#models/stock_movement'
import Supplier from '#models/supplier'
import Warehouse from '#models/warehouse'
import {
  Inventory,
  InventoryStatus,
  ProductType,
  PurchaseOrderType,
  WarehouseScope,
} from '@pentacore/models'
import User from '#models/user'
import db from '@adonisjs/lucid/services/db'
import cache from '@adonisjs/cache/services/main'
import AuditService from '#services/audit_service'
import type { HttpContext } from '@adonisjs/core/http'
import SupplierStock from '#models/supplier_stock'

@inject()
export default class InventoriesService {
  constructor(
    protected inventorySnapshots: InventorySnapshotService,
    protected audit: AuditService
  ) {}

  async inventoryIndex(warehouseId: string | null, request: InventoryIndexRequest, user: User) {
    const requestedWarehouseId = warehouseId ?? request.warehouseId ?? null
    const isGlobalView = !requestedWarehouseId || requestedWarehouseId === 'all'

    // ── Warehouse Scoping Enforcement ───────────────────────────────────
    const allowedWarehouses = user.warehouseAccess ?? null
    const isRestricted = user.warehouseScope === WarehouseScope.SPECIFIC

    if (isRestricted) {
      if (isGlobalView) {
        logger.info(
          'User restricted to specific warehouses, aggregating allowed list',
          allowedWarehouses
        )
      } else if (!allowedWarehouses.includes(requestedWarehouseId!)) {
        logger.warn('User attempted to access unauthorized warehouse', {
          userId: user.id,
          warehouseId: requestedWarehouseId,
        })
        throw new Error('Access denied to this warehouse')
      }
    }

    logger.info('Fetching inventory', {
      requestedWarehouseId,
      isGlobalView,
      page: request.page,
      supplierId: request.supplierId,
    })

    let isBackorderSupplier = false
    if (request.supplierId) {
      const supplier = await Supplier.find(request.supplierId)
      if (supplier && supplier.purchaseType === PurchaseOrderType.BACKORDER) {
        isBackorderSupplier = true
      }
    }

    if (isBackorderSupplier && request.supplierId) {
      const commitments = await SupplierStock.query()
        .where('supplier_id', request.supplierId)
        .select('variation_id')

      let targetWhId = !isGlobalView && requestedWarehouseId ? requestedWarehouseId : null
      if (!targetWhId) {
        const fallbackWarehouse = await Warehouse.query().first()
        targetWhId = fallbackWarehouse?.id ?? null
      }

      if (targetWhId) {
        for (const commitment of commitments) {
          const exists = await WarehouseStock.query()
            .where('warehouse_id', targetWhId)
            .where('variation_id', commitment.variationId)
            .first()
          if (!exists) {
            await WarehouseStock.create({
              warehouseId: targetWhId,
              variationId: commitment.variationId,
              good: 0,
              semiDamaged: 0,
              damaged: 0,
              reserved: 0,
              lowStockLevel: 0,
              criticalLevel: 0,
              bufferStock: 0,
              isActive: true,
            })
          }
        }
      }
    }

    if (request.date !== undefined) {
      logger.info(`Date provided: ${request.date}, fetching inventory snapshot for that date`)
      if (isGlobalView) {
        return this.inventorySnapshots.getGlobalStockAtDate(
          request,
          isRestricted ? allowedWarehouses : null,
          true
        )
      }
      return this.inventorySnapshots.getStockAtDate(requestedWarehouseId, request, true)
    }

    if (isGlobalView) {
      logger.info('No warehouse specified, aggregating inventory across all warehouses')
      return this.getGlobalInventoryIndex(
        request,
        isRestricted ? allowedWarehouses : null,
        isBackorderSupplier
      )
    }

    logger.info('No date provided, fetching current inventory stocks')

    const query = WarehouseStock.query()
      .select('warehouse_stocks.*')
      .where('warehouse_id', requestedWarehouseId)
      .preload('batches')
      .preload('variation', (variationQuery) => {
        variationQuery
          .select('id', 'name', 'sku', 'productId', 'buyingPrice')
          .preload('prices')
          .preload('product', (productQuery) => {
            productQuery.select('id', 'name', 'type', 'categoryId').preload('category')
          })
      })

    if (isBackorderSupplier && request.supplierId) {
      query.whereHas('variation', (vq: any) => {
        vq.whereHas('supplierStocks', (sc: any) => {
          sc.where('supplier_id', request.supplierId!)
        })
      })
    }

    const poSubquerySql = `
      SELECT ioi.variation_id, SUM(GREATEST(0, COALESCE(ioi.expected_amount, 0) - COALESCE(ioi.received, 0))) as on_order_confirmed
      FROM inventory_order_items as ioi
      JOIN inventory_orders as io ON io.id = ioi.inventory_order_id
      WHERE io.type = 'purchase'
        AND io.status NOT IN ('draft', 'quote')
        AND io.warehouse_id = ?
      GROUP BY ioi.variation_id
    `

    const todayStart = DateTime.now().setZone('Asia/Manila').startOf('day').toJSDate()

    const todayMovementSubquerySql = `
      SELECT sm.variation_id, MAX(sm.created_at) as last_movement_at, COUNT(*) as movement_count_today
      FROM stock_movements as sm
      WHERE sm.warehouse_id = ?
        AND sm.created_at >= ?
      GROUP BY sm.variation_id
    `

    query
      .select(
        db.raw(
          'GREATEST(0, warehouse_stocks.good - warehouse_stocks.reserved) as on_hand_available'
        ),
        db.raw('COALESCE(po.on_order_confirmed, 0) as on_order_confirmed'),
        db.raw(
          'GREATEST(0, warehouse_stocks.good - warehouse_stocks.reserved) + COALESCE(po.on_order_confirmed, 0) as inventory_position'
        ),
        db.raw(
          'CASE WHEN today_m.last_movement_at IS NOT NULL THEN true ELSE false END as has_movement_today'
        ),
        db.raw('today_m.last_movement_at as last_movement_at'),
        db.raw('COALESCE(today_m.movement_count_today, 0) as movement_count_today')
      )
      .joinRaw(
        `LEFT JOIN (${poSubquerySql}) as po ON po.variation_id = warehouse_stocks.variation_id`,
        [requestedWarehouseId]
      )
      .joinRaw(
        `LEFT JOIN (${todayMovementSubquerySql}) as today_m ON today_m.variation_id = warehouse_stocks.variation_id`,
        [requestedWarehouseId, todayStart]
      )

    let summary: {
      inStock: number
      inactive: number
      critical: number
      lowStock: number
      backorder: number
      needsFulfillment: number
      outOfStock: number
      slowMoving: number
    }
    const summaryQueryBuilder = WarehouseStock.query()
      .where('warehouse_stocks.warehouse_id', requestedWarehouseId)
      .join('variations', 'variations.id', 'warehouse_stocks.variation_id')
      .join('products', 'products.id', 'variations.product_id')
      .joinRaw(
        `LEFT JOIN (${poSubquerySql}) as po ON po.variation_id = warehouse_stocks.variation_id`,
        [requestedWarehouseId]
      )

    if (isBackorderSupplier && request.supplierId) {
      summaryQueryBuilder.whereExists((sub) => {
        sub
          .from('supplier_stocks')
          .whereRaw('supplier_stocks.variation_id = variations.id')
          .where('supplier_stocks.supplier_id', request.supplierId!)
      })
    }

    if (request.category) {
      summaryQueryBuilder.where('products.category_id', request.category)
    }
    if (request.subCategory) {
      summaryQueryBuilder.where('products.sub_category_id', request.subCategory)
    }
    if (request.query) {
      summaryQueryBuilder.where((b) =>
        b
          .whereILike('variations.sku', `%${request.query}%`)
          .orWhereILike('variations.name', `%${request.query}%`)
          .orWhereILike('products.name', `%${request.query}%`)
      )
    }

    const avail =
      '(GREATEST(0, warehouse_stocks.good - warehouse_stocks.reserved) + COALESCE(po.on_order_confirmed, 0))'
    const isSlow = `products.type = '${ProductType.SLOW}'`
    const isNotSlow = `(products.type != '${ProductType.SLOW}' OR products.type IS NULL)`

    const summaryQuery = await summaryQueryBuilder
      .select([
        db.raw(
          `count(case when warehouse_stocks.is_active = true and (warehouse_stocks.good - warehouse_stocks.reserved) < 0 then 1 end) as backorder`
        ),
        db.raw(
          `count(case when warehouse_stocks.is_active = true and ${isSlow} and ${avail} >= 0 then 1 end) as slow_moving`
        ),
        db.raw(
          `count(case when warehouse_stocks.is_active = true and ${isNotSlow} and ${avail} > warehouse_stocks.low_stock_level then 1 end) as in_stock`
        ),
        db.raw(
          `count(case when warehouse_stocks.is_active = true and ${isNotSlow} and ${avail} > warehouse_stocks.critical_level and ${avail} <= warehouse_stocks.low_stock_level then 1 end) as low_stock`
        ),
        db.raw(
          `count(case when warehouse_stocks.is_active = true and ${isNotSlow} and ${avail} > 0 and ${avail} <= warehouse_stocks.critical_level then 1 end) as critical`
        ),
        db.raw(
          `count(case when warehouse_stocks.is_active = true and ${isNotSlow} and ${avail} = 0 then 1 end) as out_of_stock`
        ),
        db.raw('count(case when warehouse_stocks.is_active = false then 1 end) as inactive'),
      ])
      .first()

    summary = {
      inStock: Number(summaryQuery?.$extras?.in_stock || 0),
      inactive: Number(summaryQuery?.$extras?.inactive || 0),
      critical: Number(summaryQuery?.$extras?.critical || 0),
      lowStock: Number(summaryQuery?.$extras?.low_stock || 0),
      backorder: Number(summaryQuery?.$extras?.backorder || 0),
      needsFulfillment: Number(summaryQuery?.$extras?.backorder || 0),
      outOfStock: Number(summaryQuery?.$extras?.out_of_stock || 0),
      slowMoving: Number(summaryQuery?.$extras?.slow_moving || 0),
    }

    if (request.query) {
      query.whereHas('variation', (variationQuery) => {
        variationQuery
          .whereILike('sku', `%${request.query}%`)
          .orWhereILike('name', `%${request.query}%`)
          .orWhereHas('product', (productQuery) => {
            productQuery.whereILike('name', `%${request.query}%`)
          })
      })
    }

    if (request.status && request.status.length > 0) {
      logger.info(`Filtering inventory by statuses: ${request.status.join(', ')}`)
      query.where((builder) => {
        for (const status of request.status!) {
          builder.orWhere((subQuery) => this.applyStatusFilter(subQuery, status))
        }
      })
    } else if (!request.includeAll) {
      query.where((builder) => {
        builder
          .where('warehouse_stocks.is_active', true)
          .orWhereRaw(
            'GREATEST(0, warehouse_stocks.good - warehouse_stocks.reserved) + COALESCE(po.on_order_confirmed, 0) > 0'
          )
      })
    }

    if (request.category) {
      logger.info(`Filtering inventory by category_id: ${request.category}`)
      query.whereHas('variation', (variationQuery) => {
        variationQuery.whereHas('product', (productQuery) => {
          productQuery.where('category_id', request.category!)
        })
      })
    }

    if (request.subCategory) {
      logger.info(`Filtering inventory by sub_category_id: ${request.subCategory}`)
      query.whereHas('variation', (variationQuery) => {
        variationQuery.whereHas('product', (productQuery) => {
          productQuery.where('sub_category_id', request.subCategory!)
        })
      })
    }

    if (request.type) {
      logger.info(`Filtering inventory by product type: ${request.type}`)
      query.whereHas('variation', (variationQuery) => {
        variationQuery.whereHas('product', (productQuery) => {
          productQuery.where('type', request.type!)
        })
      })
    }

    query
      .join('variations as sort_v', 'sort_v.id', 'warehouse_stocks.variation_id')
      .join('products as sort_p', 'sort_p.id', 'sort_v.product_id').orderByRaw(`
        CASE
          WHEN today_m.last_movement_at IS NOT NULL THEN 0
          ELSE 1
        END ASC,
        today_m.last_movement_at DESC NULLS LAST,
        CASE
          WHEN sort_p.type = '${ProductType.SLOW}' THEN 7
          WHEN warehouse_stocks.is_active = false THEN 6
          WHEN (warehouse_stocks.good - warehouse_stocks.reserved) < 0 THEN 1
          WHEN ${avail} = 0 THEN 2
          WHEN ${avail} <= warehouse_stocks.critical_level THEN 3
          WHEN ${avail} <= warehouse_stocks.low_stock_level THEN 4
          ELSE 5
        END ASC
      `)

    logger.info('successfully grabbed inventory data, applying pagination')
    const paginated = await query.paginate(request.page, request.pageSize || 20)

    const commitmentQuery = SupplierStock.query()
      .select('variation_id')
      .sum('quantity_promised as total_promised')
      .groupBy('variation_id')

    if (isBackorderSupplier && request.supplierId) {
      commitmentQuery.where('supplier_id', request.supplierId)
    }

    const commitments = await commitmentQuery

    const commitmentMap = new Map<number, number>()
    for (const c of commitments) {
      commitmentMap.set(c.variationId, Number(c.$extras.total_promised || 0))
    }

    for (const stock of paginated) {
      stock.$extras.supplierStocks = commitmentMap.get(stock.variationId) ?? 0
      stock.$extras.supplier_stocks = commitmentMap.get(stock.variationId) ?? 0
      stock.$extras.hasMovementToday = Boolean(stock.$extras.has_movement_today)
      stock.$extras.lastMovementAt = stock.$extras.last_movement_at ?? null
      stock.$extras.movementCountToday = Number(stock.$extras.movement_count_today ?? 0)
    }

    logger.info('pagination applied, returning response with summary')
    return {
      ...paginated.toJSON(),
      summary,
    }
  }

  private async getGlobalInventoryIndex(
    request: InventoryIndexRequest,
    allowedWarehouseIds: string[] | null,
    isBackorderSupplier: boolean = false
  ) {
    const query = WarehouseStock.query().preload('variation', (variationQuery) => {
      variationQuery
        .select('id', 'name', 'sku', 'productId', 'buyingPrice')
        .preload('prices')
        .preload('product', (productQuery) => {
          productQuery
            .select('id', 'name', 'type', 'categoryId', 'subCategoryId')
            .preload('category')
        })
    })

    if (allowedWarehouseIds) {
      query.whereIn('warehouse_id', allowedWarehouseIds)
    }

    if (isBackorderSupplier && request.supplierId) {
      query.whereHas('variation', (vq: any) => {
        vq.whereHas('supplierStocks', (sc: any) => {
          sc.where('supplier_id', request.supplierId!)
        })
      })
    }

    const stocks = await query

    const aggregatedMap = new Map<number, WarehouseStock>()

    for (const stock of stocks) {
      const existing = aggregatedMap.get(stock.variationId)

      if (!existing) {
        const seed = new WarehouseStock()
        seed.id = stock.id
        seed.warehouseId = 'all'
        seed.variationId = stock.variationId
        seed.isActive = stock.isActive
        seed.variation = stock.variation

        seed.criticalLevel = 0
        seed.lowStockLevel = 0
        seed.reserved = 0
        seed.good = 0
        seed.semiDamaged = 0
        seed.damaged = 0

        aggregatedMap.set(stock.variationId, seed)
      }

      const current = aggregatedMap.get(stock.variationId)!
      current.isActive = current.isActive || stock.isActive
      current.criticalLevel += stock.criticalLevel || 0
      current.lowStockLevel += stock.lowStockLevel || 0
      current.reserved += stock.reserved || 0
      current.good += stock.good || 0
      current.semiDamaged += stock.semiDamaged || 0
      current.damaged += stock.damaged || 0
    }

    let aggregated = Array.from(aggregatedMap.values())

    if (request.query) {
      const q = request.query.toLowerCase()
      aggregated = aggregated.filter((stock) => {
        const variationName = stock.variation?.name?.toLowerCase() ?? ''
        const sku = stock.variation?.sku?.toLowerCase() ?? ''
        const productName = stock.variation?.product?.name?.toLowerCase() ?? ''
        return variationName.includes(q) || sku.includes(q) || productName.includes(q)
      })
    }

    if (request.category) {
      aggregated = aggregated.filter(
        (stock) => stock.variation?.product?.categoryId === request.category
      )
    }

    if (request.subCategory) {
      aggregated = aggregated.filter(
        (stock) => stock.variation?.product?.subCategoryId === request.subCategory
      )
    }

    if (request.type) {
      aggregated = aggregated.filter((stock) => stock.variation?.product?.type === request.type)
    }

    const summary = {
      inStock: 0,
      inactive: 0,
      critical: 0,
      lowStock: 0,
      backorder: 0,
      needsFulfillment: 0,
      outOfStock: 0,
      slowMoving: 0,
    }

    for (const stock of aggregated) {
      switch (this.computeInventoryStatus(stock)) {
        case InventoryStatus.IN_STOCK:
          summary.inStock += 1
          break
        case InventoryStatus.UNAVAILABLE:
          summary.inactive += 1
          break
        case InventoryStatus.CRITICAL:
          summary.critical += 1
          break
        case InventoryStatus.LOW_STOCK:
          summary.lowStock += 1
          break
        case InventoryStatus.BACKORDER:
          summary.backorder += 1
          summary.needsFulfillment += 1
          break
        case InventoryStatus.OUT_OF_STOCK:
          summary.outOfStock += 1
          break
        case InventoryStatus.SLOW_MOVING:
          summary.slowMoving += 1
          break
      }
    }

    if (request.status && request.status.length > 0) {
      const selectedStatuses = new Set(request.status)
      aggregated = aggregated.filter((stock) =>
        selectedStatuses.has(this.computeInventoryStatus(stock))
      )
    } else if (!request.includeAll) {
      aggregated = aggregated.filter(
        (stock) => stock.isActive || stock.good + stock.semiDamaged + stock.damaged > 0
      )
    }

    const todayStart = DateTime.now().setZone('Asia/Manila').startOf('day').toJSDate()

    const movementQuery = StockMovement.query()
      .select('variation_id')
      .max('created_at as last_movement_at')
      .count('* as movement_count_today')
      .where('created_at', '>=', todayStart)
      .groupBy('variation_id')

    if (allowedWarehouseIds) {
      movementQuery.whereIn('warehouse_id', allowedWarehouseIds)
    }

    const todayMovements = await movementQuery
    const movementMap = new Map<number, { lastMovementAt: Date | string; count: number }>()
    for (const m of todayMovements) {
      movementMap.set(m.variationId, {
        lastMovementAt: m.$extras.last_movement_at,
        count: Number(m.$extras.movement_count_today || 0),
      })
    }

    for (const stock of aggregated) {
      const movement = movementMap.get(stock.variationId)
      if (movement) {
        stock.$extras.hasMovementToday = true
        stock.$extras.has_movement_today = true
        stock.$extras.lastMovementAt = movement.lastMovementAt
        stock.$extras.last_movement_at = movement.lastMovementAt
        stock.$extras.movementCountToday = movement.count
        stock.$extras.movement_count_today = movement.count
      } else {
        stock.$extras.hasMovementToday = false
        stock.$extras.has_movement_today = false
        stock.$extras.lastMovementAt = null
        stock.$extras.last_movement_at = null
        stock.$extras.movementCountToday = 0
        stock.$extras.movement_count_today = 0
      }
    }

    aggregated.sort((a, b) => {
      const aMovement = movementMap.get(a.variationId)
      const bMovement = movementMap.get(b.variationId)

      if (Boolean(aMovement) !== Boolean(bMovement)) {
        return aMovement ? -1 : 1
      }

      if (aMovement && bMovement) {
        const timeA = new Date(aMovement.lastMovementAt).getTime()
        const timeB = new Date(bMovement.lastMovementAt).getTime()
        if (timeB !== timeA) {
          return timeB - timeA
        }
      }

      const statusOrder: Record<InventoryStatus, number> = {
        [InventoryStatus.BACKORDER]: 1,
        [InventoryStatus.OUT_OF_STOCK]: 2,
        [InventoryStatus.CRITICAL]: 3,
        [InventoryStatus.LOW_STOCK]: 4,
        [InventoryStatus.IN_STOCK]: 5,
        [InventoryStatus.SLOW_MOVING]: 6,
        [InventoryStatus.UNAVAILABLE]: 7,
      }

      return (
        statusOrder[this.computeInventoryStatus(a)] - statusOrder[this.computeInventoryStatus(b)]
      )
    })

    const perPage = request.pageSize || 20
    const currentPage = request.page || 1
    const total = aggregated.length
    const lastPage = Math.max(1, Math.ceil(total / perPage))
    const offset = (currentPage - 1) * perPage
    const data = aggregated.slice(offset, offset + perPage)

    const commitmentQuery = SupplierStock.query()
      .select('variation_id')
      .sum('quantity_promised as total_promised')
      .groupBy('variation_id')

    if (isBackorderSupplier && request.supplierId) {
      commitmentQuery.where('supplier_id', request.supplierId)
    }

    const commitments = await commitmentQuery

    const commitmentMap = new Map<number, number>()
    for (const c of commitments) {
      commitmentMap.set(c.variationId, Number(c.$extras.total_promised || 0))
    }

    for (const stock of data) {
      stock.$extras.supplierStocks = commitmentMap.get(stock.variationId) ?? 0
      stock.$extras.supplier_stocks = commitmentMap.get(stock.variationId) ?? 0
    }

    return {
      meta: {
        total,
        perPage,
        currentPage,
        lastPage,
        firstPage: 1,
        firstPageUrl: null,
        lastPageUrl: null,
        nextPageUrl: null,
        previousPageUrl: null,
      },
      data,
      summary,
    }
  }

  async getInventory(
    warehouseId: string | null,
    variationId: number,
    supplierId?: string | null
  ): Promise<Inventory | null> {
    logger.info(
      `Fetching inventories for warehouse ID: ${warehouseId ?? 'all'} and variation ID: ${variationId}`
    )

    let supplierStock: number | null = null

    if (supplierId) {
      const supplier = await Supplier.find(supplierId)
      if (supplier && supplier.purchaseType === PurchaseOrderType.BACKORDER) {
        const commitment = await SupplierStock.query()
          .where('supplier_id', supplierId)
          .where('variation_id', variationId)
          .first()

        supplierStock = commitment?.quantityPromised ?? 0
      }
    }

    if (warehouseId) {
      const stock = await WarehouseStock.query()
        .where('warehouse_id', warehouseId)
        .where('variation_id', variationId)
        .preload('batches')
        .preload('variation', (q) => {
          q.select('id', 'name', 'sku', 'productId', 'buyingPrice').preload('product', (pq) => {
            pq.select('id', 'name', 'type', 'categoryId')
          })
        })
        .first()

      if (!stock) return null

      const json = stock.toJSON() as Inventory
      json.supplierStocks = supplierStock
      return json
    }

    const stocks = await WarehouseStock.query()
      .where('variation_id', variationId)
      .preload('variation', (q) => {
        q.select('id', 'name', 'sku', 'productId', 'buyingPrice').preload('product', (pq) => {
          pq.select('id', 'name', 'type', 'categoryId')
        })
      })

    if (stocks.length === 0) return null

    const variation = stocks[0].variation
    const aggregated: Inventory = {
      id: 0,
      warehouseId: 'all',
      variationId,
      isActive: stocks.some((s) => s.isActive),
      criticalLevel: 0,
      lowStockLevel: 0,
      bufferStock: 0,
      good: 0,
      semiDamaged: 0,
      damaged: 0,
      reserved: 0,
      status: null,
      createdAt: null,
      updatedAt: null,
      warehouse: null,
      variation: variation ? (variation.toJSON() as any) : null,
      batches: [],
      supplierStocks: supplierStock,
    }

    for (const s of stocks) {
      aggregated.good += s.good
      aggregated.semiDamaged += s.semiDamaged
      aggregated.damaged += s.damaged
      aggregated.reserved += s.reserved
    }

    return aggregated
  }

  async toggleAvailability(
    warehouseId: string,
    variationId: number,
    actor?: User,
    ctx?: HttpContext
  ) {
    const stock = await WarehouseStock.query()
      .where('warehouse_id', warehouseId)
      .where('variation_id', variationId)
      .firstOrFail()
    const oldValues = stock.toJSON()

    logger.info(
      `Toggling availability for warehouse stock (warehouse: ${warehouseId}, variation: ${variationId}) to ${!stock.isActive}`
    )

    stock.isActive = !stock.isActive
    await stock.save()

    logger.info(`Warehouse stock availability updated successfully`, {
      warehouseId,
      variationId,
      isActive: stock.isActive,
    })

    if (actor) {
      await this.audit.log(actor, {
        event: 'inventory.availability_toggled',
        auditableType: 'WarehouseStock',
        auditableId: stock.id.toString(),
        oldValues,
        newValues: stock.toJSON(),
        ctx,
      })
    }

    return {
      message: 'Warehouse stock availability updated successfully',
      isActive: stock.isActive,
    }
  }

  async getStockMovements(request: StockMovementIndexRequest) {
    const query = StockMovement.query()
      .select('stock_movements.*')
      .join('variations', 'variations.id', 'stock_movements.variation_id')
      .join('products', 'products.id', 'variations.product_id')
      .join('warehouses', 'warehouses.id', 'stock_movements.warehouse_id')
      .preload('variation', (q) => {
        q.select('id', 'name', 'sku', 'product_id').preload('product', (pq) =>
          pq.select('id', 'name', 'category_id', 'sub_category_id')
        )
      })
      .preload('warehouse', (q) => q.select('id', 'name'))
      .orderBy('stock_movements.created_at', 'desc')

    if (request.warehouseId) query.where('stock_movements.warehouse_id', request.warehouseId)

    if (request.query)
      query.where((b) =>
        b
          .whereILike('variations.sku', `%${request.query}%`)
          .orWhereILike('variations.name', `%${request.query}%`)
          .orWhereILike('products.name', `%${request.query}%`)
      )

    if (request.category) query.where('products.category_id', request.category)

    if (request.subCategory) query.where('products.sub_category_id', request.subCategory)

    if (request.date?.fromDate)
      query.where('stock_movements.created_at', '>=', request.date.fromDate)

    if (request.date?.toDate) query.where('stock_movements.created_at', '<=', request.date.toDate)

    return query.paginate(request.page, request.pageSize)
  }

  async updateThreshold(
    warehouseId: string,
    variationId: number,
    request: InventoryUpdateThresholdRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info(
      `Updating threshold for warehouse stock (warehouse: ${warehouseId}, variation: ${variationId})`,
      {
        criticalLevel: request.criticalLevel,
        lowStockLevel: request.lowStockLevel,
        bufferStock: request.bufferStock,
      }
    )

    const stock = await WarehouseStock.query()
      .where('warehouse_id', warehouseId)
      .where('variation_id', variationId)
      .firstOrFail()
    const oldValues = stock.toJSON()

    stock.criticalLevel = request.criticalLevel
    stock.lowStockLevel = request.lowStockLevel
    stock.bufferStock = request.bufferStock ?? 0
    await stock.save()

    logger.info(`Warehouse stock thresholds updated successfully`, {
      warehouseId,
      variationId,
      criticalLevel: stock.criticalLevel,
      lowStockLevel: stock.lowStockLevel,
      bufferStock: stock.bufferStock,
    })

    // Invalidate sales:performance cache for cross-dashboard synchronization
    try {
      await cache.delete({ key: 'sales:performance:all' })
      if (warehouseId) {
        await cache.delete({ key: `sales:performance:${warehouseId}` })
      }
      await db.from('cache').where('key', 'like', 'sales:performance:%').delete()
    } catch (cacheErr) {
      logger.warn(
        { err: cacheErr },
        'InventoriesService.updateThreshold: Failed to clear performance cache'
      )
    }

    if (actor) {
      await this.audit.log(actor, {
        event: 'inventory.threshold_updated',
        auditableType: 'WarehouseStock',
        auditableId: stock.id.toString(),
        oldValues,
        newValues: stock.toJSON(),
        ctx,
      })
    }

    return {
      message: 'Warehouse stock thresholds updated successfully',
      criticalLevel: stock.criticalLevel,
      lowStockLevel: stock.lowStockLevel,
      bufferStock: stock.bufferStock,
    }
  }

  private applyStatusFilter(query: any, status: InventoryStatus) {
    const availableExpr = '(good + semi_damaged + damaged - reserved)'

    switch (status) {
      case InventoryStatus.BACKORDER:
        query.where('is_active', true).whereRaw(`${availableExpr} < 0`)
        break
      case InventoryStatus.SLOW_MOVING:
        query
          .where('is_active', true)
          .whereRaw(`${availableExpr} >= 0`)
          .whereHas('variation', (vq: any) => {
            vq.whereHas('product', (pq: any) => {
              pq.where('type', ProductType.SLOW)
            })
          })
        break
      case InventoryStatus.OUT_OF_STOCK:
        query
          .where('is_active', true)
          .whereRaw(`${availableExpr} = 0`)
          .whereHas('variation', (vq: any) => {
            vq.whereHas('product', (pq: any) => {
              pq.where((tpq: any) => {
                tpq.where('type', '!=', ProductType.SLOW).orWhereNull('type')
              })
            })
          })
        break
      case InventoryStatus.CRITICAL:
        query
          .where('is_active', true)
          .whereRaw(`${availableExpr} > 0`)
          .whereRaw(`${availableExpr} <= critical_level`)
          .whereHas('variation', (vq: any) => {
            vq.whereHas('product', (pq: any) => {
              pq.where((tpq: any) => {
                tpq.where('type', '!=', ProductType.SLOW).orWhereNull('type')
              })
            })
          })
        break
      case InventoryStatus.LOW_STOCK:
        query
          .where('is_active', true)
          .whereRaw(`${availableExpr} > critical_level`)
          .whereRaw(`${availableExpr} <= low_stock_level`)
          .whereHas('variation', (vq: any) => {
            vq.whereHas('product', (pq: any) => {
              pq.where((tpq: any) => {
                tpq.where('type', '!=', ProductType.SLOW).orWhereNull('type')
              })
            })
          })
        break
      case InventoryStatus.IN_STOCK:
        query
          .where('is_active', true)
          .whereRaw(`${availableExpr} > low_stock_level`)
          .whereHas('variation', (vq: any) => {
            vq.whereHas('product', (pq: any) => {
              pq.where((tpq: any) => {
                tpq.where('type', '!=', ProductType.SLOW).orWhereNull('type')
              })
            })
          })
        break
      case InventoryStatus.UNAVAILABLE:
        query.where('is_active', false)
        break
    }
  }

  private computeInventoryStatus(stock: WarehouseStock): InventoryStatus {
    if (!stock.isActive) {
      return InventoryStatus.UNAVAILABLE
    }

    const available = stock.good + stock.semiDamaged + stock.damaged - stock.reserved

    if (available < 0) {
      return InventoryStatus.BACKORDER
    }

    if (stock.variation?.product?.type === ProductType.SLOW) {
      return InventoryStatus.SLOW_MOVING
    }

    if (available === 0) {
      return InventoryStatus.OUT_OF_STOCK
    }

    if (available <= stock.criticalLevel) {
      return InventoryStatus.CRITICAL
    }

    if (available <= stock.lowStockLevel) {
      return InventoryStatus.LOW_STOCK
    }

    return InventoryStatus.IN_STOCK
  }
}
