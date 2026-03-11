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
import { InventoryStatus } from '@pentacore/models'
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
            productQuery.select('id', 'name')
          })
      })

    let summary: {}

    const summaryQueryBuilder = WarehouseStock.query().where('warehouse_id', warehouseId)

    if (request.category) {
      summaryQueryBuilder.whereHas('variation', (variationQuery) => {
        variationQuery.whereHas('product', (productQuery) => {
          productQuery.where('category_id', request.category!)
        })
      })
    }

    if (request.subCategory) {
      summaryQueryBuilder.whereHas('variation', (variationQuery) => {
        variationQuery.whereHas('product', (productQuery) => {
          productQuery.where('sub_category_id', request.subCategory!)
        })
      })
    }

    if (request.query) {
      summaryQueryBuilder.whereHas('variation', (variationQuery) => {
        variationQuery
          .whereILike('sku', `%${request.query}%`)
          .orWhereILike('name', `%${request.query}%`)
          .orWhereHas('product', (productQuery) => {
            productQuery.whereILike('name', `%${request.query}%`)
          })
      })
    }

    const summaryQuery = await summaryQueryBuilder
      .select([
        db.raw('count(case when warehouse_stocks.is_active = true then 1 end) as active'),
        db.raw('count(case when warehouse_stocks.is_active = false then 1 end) as inactive'),
        db.raw(
          'count(case when warehouse_stocks.is_active = true and (warehouse_stocks.good + warehouse_stocks.semi_damaged + warehouse_stocks.damaged - warehouse_stocks.reserved) > 0 and (warehouse_stocks.good + warehouse_stocks.semi_damaged + warehouse_stocks.damaged - warehouse_stocks.reserved) <= warehouse_stocks.critical_level then 1 end) as critical'
        ),
        db.raw(
          'count(case when warehouse_stocks.is_active = true and (warehouse_stocks.good + warehouse_stocks.semi_damaged + warehouse_stocks.damaged - warehouse_stocks.reserved) > warehouse_stocks.critical_level and (warehouse_stocks.good + warehouse_stocks.semi_damaged + warehouse_stocks.damaged - warehouse_stocks.reserved) <= warehouse_stocks.low_stock_level then 1 end) as low_stock'
        ),
        db.raw(
          'count(case when warehouse_stocks.is_active = true and (warehouse_stocks.good + warehouse_stocks.semi_damaged + warehouse_stocks.damaged - warehouse_stocks.reserved) <= 0 then 1 end) as out_of_stock'
        ),
      ])
      .first()

    summary = {
      active: Number(summaryQuery?.$extras?.active || 0),
      inactive: Number(summaryQuery?.$extras?.inactive || 0),
      critical: Number(summaryQuery?.$extras?.critical || 0),
      lowStock: Number(summaryQuery?.$extras?.low_stock || 0),
      outOfStock: Number(summaryQuery?.$extras?.out_of_stock || 0),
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

    query.orderByRaw(`
      CASE
        WHEN is_active = false THEN 5
        WHEN (good + semi_damaged + damaged - reserved) <= 0 THEN 1
        WHEN (good + semi_damaged + damaged - reserved) <= critical_level THEN 2
        WHEN (good + semi_damaged + damaged - reserved) <= low_stock_level THEN 3
        ELSE 4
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
    logger.info(`Fetching stock movements for`, {
      page: request.page,
      pageSize: request.pageSize,
      warehouseId: request.warehouseId,
      query: request.query,
      category: request.category,
      subCategory: request.subCategory,
      dateFrom: request.date?.fromDate,
      dateTo: request.date?.toDate,
    })

    const needsProductJoin = !!(request.category || request.subCategory || request.query)

    const query = StockMovement.query()
      .preload('variation', (variationQuery) => {
        variationQuery
          .select('id', 'name', 'sku', 'productId')
          .preload('product', (productQuery) => {
            productQuery.select('id', 'name', 'categoryId', 'subCategoryId')
          })
      })
      .preload('warehouse', (warehouseQuery) => {
        warehouseQuery.select('id', 'name')
      })
      .orderBy('stock_movements.created_at', 'desc')

    if (needsProductJoin) {
      query
        .join('variations', 'variations.id', 'stock_movements.variation_id')
        .join('products', 'products.id', 'variations.product_id')
        .select('stock_movements.*')
    }

    if (request.warehouseId) {
      logger.info(`Filtering stock movements by warehouse_id: ${request.warehouseId}`)
      query.where('stock_movements.warehouse_id', request.warehouseId)
    }

    if (request.query) {
      logger.info(`Filtering stock movements by query: "${request.query}"`)
      query.where((builder) => {
        builder
          .whereILike('variations.sku', `%${request.query}%`)
          .orWhereILike('variations.name', `%${request.query}%`)
          .orWhereILike('products.name', `%${request.query}%`)
      })
    }

    if (request.category) {
      logger.info(`Filtering stock movements by category_id: ${request.category}`)
      query.where('products.category_id', request.category)
    }

    if (request.subCategory) {
      logger.info(`Filtering stock movements by sub_category_id: ${request.subCategory}`)
      query.where('products.sub_category_id', request.subCategory)
    }

    if (request.date?.fromDate) {
      logger.info(`Filtering stock movements from date: ${request.date.fromDate}`)
      query.where('created_at', '>=', request.date.fromDate)
    }

    if (request.date?.toDate) {
      logger.info(`Filtering stock movements to date: ${request.date.toDate}`)
      query.where('created_at', '<=', request.date.toDate)
    }

    logger.info('Applying pagination to stock movements query')
    const paginated = await query.paginate(request.page, request.pageSize)

    logger.info(`Stock movements fetched successfully, total: ${paginated.total}`)
    return paginated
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

    switch (status) {
      case InventoryStatus.OUT_OF_STOCK:
        query.where('is_active', true).whereRaw(`${availableExpr} <= 0`)
        break
      case InventoryStatus.CRITICAL:
        query
          .where('is_active', true)
          .whereRaw(`${availableExpr} > 0`)
          .whereRaw(`${availableExpr} <= critical_level`)
        break
      case InventoryStatus.LOW_STOCK:
        query
          .where('is_active', true)
          .whereRaw(`${availableExpr} > critical_level`)
          .whereRaw(`${availableExpr} <= low_stock_level`)
        break
      case InventoryStatus.IN_STOCK:
        query.where('is_active', true).whereRaw(`${availableExpr} > low_stock_level`)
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
