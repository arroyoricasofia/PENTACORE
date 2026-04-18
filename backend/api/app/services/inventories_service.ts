import logger from '@adonisjs/core/services/logger'
import {
  InventoryIndexRequest,
  InventoryUpdateThresholdRequest,
  StockMovementIndexRequest,
} from '@pentacore/validators'
import { inject } from '@adonisjs/core'
import InventorySnapshotService from '#services/inventory_snapshot_service'
import WarehouseStock from '#models/warehouse_stock'
import StockMovement from '#models/stock_movement'
import { InventoryStatus, ProductType } from '@pentacore/models'
import db from '@adonisjs/lucid/services/db'

@inject()
export default class InventoriesService {
  constructor(protected inventorySnapshots: InventorySnapshotService) {}

  async inventoryIndex(warehouseId: string, request: InventoryIndexRequest) {
    logger.info(`Fetching inventory for warehouse ID: ${warehouseId} with page: ${request.page}`)

    if (request.date !== undefined && !isToday(request.date)) {
      logger.info(`Date provided: ${request.date}, fetching inventory snapshot for that date`)
      return this.inventorySnapshots.getStockAtDate(warehouseId, request, true)
    }
    logger.info('No date provided, fetching current inventory stocks')

    const query = WarehouseStock.query()
      .where('warehouse_id', warehouseId)
      .preload('batches')
      .preload('variation', (variationQuery) => {
        variationQuery
          .select('id', 'name', 'sku', 'productId')
          .preload('product', (productQuery) => {
            productQuery.select('id', 'name', 'type')
          })
      })

    // Build summary — join products so we can segment by movement type.
    // Fast Moving (or null type) feeds the standard stock-level counts.
    // Slow Moving items only count toward slow_moving (unless stock < 0 → needs_fulfillment).
    let summary: {
      inStock: number
      inactive: number
      critical: number
      lowStock: number
      needsFulfillment: number
      outOfStock: number
      slowMoving: number
    }
    const summaryQueryBuilder = WarehouseStock.query()
      .where('warehouse_stocks.warehouse_id', warehouseId)
      .join('variations', 'variations.id', 'warehouse_stocks.variation_id')
      .join('products', 'products.id', 'variations.product_id')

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
      '(warehouse_stocks.good + warehouse_stocks.semi_damaged + warehouse_stocks.damaged - warehouse_stocks.reserved)'
    const isFastOrNull = `(products.type IS NULL OR products.type != '${ProductType.SLOW}')`
    const isSlow = `products.type = '${ProductType.SLOW}'`

    const summaryQuery = await summaryQueryBuilder
      .select([
        // needs_fulfillment: any product type with stock < 0
        db.raw(
          `count(case when warehouse_stocks.is_active = true and ${avail} < 0 then 1 end) as needs_fulfillment`
        ),
        // slow_moving: active slow-moving with stock >= 0
        db.raw(
          `count(case when warehouse_stocks.is_active = true and ${isSlow} and ${avail} >= 0 then 1 end) as slow_moving`
        ),
        // in_stock: fast-moving, active, above low_stock_level
        db.raw(
          `count(case when warehouse_stocks.is_active = true and ${isFastOrNull} and ${avail} > warehouse_stocks.low_stock_level then 1 end) as in_stock`
        ),
        // low_stock: fast-moving, active, above critical but within low_stock_level
        db.raw(
          `count(case when warehouse_stocks.is_active = true and ${isFastOrNull} and ${avail} > warehouse_stocks.critical_level and ${avail} <= warehouse_stocks.low_stock_level then 1 end) as low_stock`
        ),
        // critical: fast-moving, active, above 0 but within critical_level
        db.raw(
          `count(case when warehouse_stocks.is_active = true and ${isFastOrNull} and ${avail} > 0 and ${avail} <= warehouse_stocks.critical_level then 1 end) as critical`
        ),
        // out_of_stock: fast-moving, active, exactly 0
        db.raw(
          `count(case when warehouse_stocks.is_active = true and ${isFastOrNull} and ${avail} = 0 then 1 end) as out_of_stock`
        ),
        // inactive
        db.raw('count(case when warehouse_stocks.is_active = false then 1 end) as inactive'),
      ])
      .first()

    summary = {
      inStock: Number(summaryQuery?.$extras?.in_stock || 0),
      inactive: Number(summaryQuery?.$extras?.inactive || 0),
      critical: Number(summaryQuery?.$extras?.critical || 0),
      lowStock: Number(summaryQuery?.$extras?.low_stock || 0),
      needsFulfillment: Number(summaryQuery?.$extras?.needs_fulfillment || 0),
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

    query.orderByRaw(`
      CASE
        WHEN is_active = false THEN 6
        WHEN (good + semi_damaged + damaged - reserved) < 0 THEN 1
        WHEN (good + semi_damaged + damaged - reserved) = 0 THEN 2
        WHEN (good + semi_damaged + damaged - reserved) <= critical_level THEN 3
        WHEN (good + semi_damaged + damaged - reserved) <= low_stock_level THEN 4
        ELSE 5
      END ASC
    `)

    logger.info('successfully grabbed inventory data, applying pagination')
    const paginated = await query.paginate(request.page, request.pageSize || 20)

    logger.info('pagination applied, returning response with summary')
    return {
      ...paginated.toJSON(),
      summary,
    }
  }

  async getInventory(warehouseId: string, variationId: number) {
    logger.info(
      `Fetching inventories for warehouse ID: ${warehouseId} and variation IDs: ${variationId}`
    )
    return WarehouseStock.query()
      .where('warehouse_id', warehouseId)
      .where('variation_id', variationId)
      .preload('batches')
  }

  async toggleAvailability(warehouseId: string, variationId: number) {
    const stock = await WarehouseStock.query()
      .where('warehouse_id', warehouseId)
      .where('variation_id', variationId)
      .firstOrFail()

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
    request: InventoryUpdateThresholdRequest
  ) {
    logger.info(
      `Updating threshold for warehouse stock (warehouse: ${warehouseId}, variation: ${variationId})`,
      { criticalLevel: request.criticalLevel, lowStockLevel: request.lowStockLevel }
    )

    const stock = await WarehouseStock.query()
      .where('warehouse_id', warehouseId)
      .where('variation_id', variationId)
      .firstOrFail()

    stock.criticalLevel = request.criticalLevel
    stock.lowStockLevel = request.lowStockLevel
    await stock.save()

    logger.info(`Warehouse stock thresholds updated successfully`, {
      warehouseId,
      variationId,
      criticalLevel: stock.criticalLevel,
      lowStockLevel: stock.lowStockLevel,
    })

    return {
      message: 'Warehouse stock thresholds updated successfully',
      criticalLevel: stock.criticalLevel,
      lowStockLevel: stock.lowStockLevel,
    }
  }

  private applyStatusFilter(query: any, status: InventoryStatus) {
    const availableExpr = '(good + semi_damaged + damaged - reserved)'
    // Fast-moving or unassigned products only (used for stock-level filters)
    const fastOnly = `(EXISTS (SELECT 1 FROM variations v JOIN products p ON p.id = v.product_id WHERE v.id = warehouse_stocks.variation_id AND (p.type IS NULL OR p.type != '${ProductType.SLOW}')))`

    switch (status) {
      case InventoryStatus.NEEDS_FULFILLMENT:
        // Global — any product type with backorder (stock < 0)
        query.where('is_active', true).whereRaw(`${availableExpr} < 0`)
        break
      case InventoryStatus.SLOW_MOVING:
        // Active slow-moving items with no backorder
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
        query.where('is_active', true).whereRaw(`${availableExpr} = 0`).whereRaw(fastOnly)
        break
      case InventoryStatus.CRITICAL:
        query
          .where('is_active', true)
          .whereRaw(`${availableExpr} > 0`)
          .whereRaw(`${availableExpr} <= critical_level`)
          .whereRaw(fastOnly)
        break
      case InventoryStatus.LOW_STOCK:
        query
          .where('is_active', true)
          .whereRaw(`${availableExpr} > critical_level`)
          .whereRaw(`${availableExpr} <= low_stock_level`)
          .whereRaw(fastOnly)
        break
      case InventoryStatus.IN_STOCK:
        query
          .where('is_active', true)
          .whereRaw(`${availableExpr} > low_stock_level`)
          .whereRaw(fastOnly)
        break
      case InventoryStatus.UNAVAILABLE:
        query.where('is_active', false)
        break
    }
  }
}

function isToday(date: Date): boolean {
  const today = new Date()
  return date.toDateString() === today.toDateString()
}
