import logger from '@adonisjs/core/services/logger'
import { InventoryIndexRequest } from '@pentacore/validators'
import { inject } from '@adonisjs/core'
import InventorySnapshotService from '#services/inventory_snapshot_service'
import WarehouseStock from '#models/warehouse_stock'
import { InventoryStatus } from '@pentacore/models'

@inject()
export default class InventoriesService {
  constructor(protected inventorySnapshots: InventorySnapshotService) {}

  async inventoryIndex(warehouseId: string, request: InventoryIndexRequest) {
    logger.info(`Fetching inventory for warehouse ID: ${warehouseId} with page: ${request.page}`)

    if (request.date !== undefined && !isToday(request.date)) {
      logger.info(`Date provided: ${request.date}, fetching inventory snapshot for that date`)
      return this.inventorySnapshots.getStockAtDate(warehouseId, request)
    }
    logger.info('No date provided, fetching current inventory stocks')

    const query = WarehouseStock.query().where('warehouse_id', warehouseId)

    if (request.query) {
      query.whereILike('variation_id', `%${request.query}%`)
    }

    if (request.category && request.category.length > 0) {
      logger.info(`Filtering inventory by categories: ${request.category.join(', ')}`)
      query.where((builder) => {
        for (const status of request.category!) {
          builder.orWhere((subQuery) => this.applyStatusFilter(subQuery, status))
        }
      })
    }

    logger.info('successfully grabbed inventory data, applying pagination')
    return query.paginate(request.page, 20)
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

  private applyStatusFilter(query: any, status: InventoryStatus) {
    const availableExpr = '(good + semi_damaged + damaged - reserved)'

    switch (status) {
      case InventoryStatus.OUT_OF_SOCK:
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
