import { inject } from '@adonisjs/core'
import StocksService from '#services/stocks_service'
import { InventoryOrderItemRequest, UpdateInventoryOrderItemRequest } from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import InventoryOrderItem from '#models/inventory_order_item'
import { InventoryOrderStatus } from '@pentacore/models'
import InventoryOrder from '#models/inventory_order'

@inject()
export default class InventoryOrderItemsService {
  constructor(protected stocks: StocksService) {}

  async addItem(inventoryOrderId: string, request: InventoryOrderItemRequest) {
    logger.info(`Creating new Inventory Order Item`, request)
    const inventoryOrder = await InventoryOrder.findOrFail(inventoryOrderId)

    const orderItem = await inventoryOrder.related('items').create({
      variationId: request.variationId,
      supply: request.supply,
      expectedAmount: request.amount,
    })

    logger.info(`Creating new Inventory Order Item`, orderItem)
    return orderItem
  }

  async updateItem(inventoryOrderId: string, request: UpdateInventoryOrderItemRequest) {
    logger.info(`Updating inventory order item with ID`, request)
    const item = await InventoryOrderItem.findOrFail(request.itemId)
    const inventoryOrder = await item
      .related('inventoryOrder')
      .query()
      .where('id', inventoryOrderId)
      .select('id', 'status')
      .firstOrFail()

    if (request.variationId) {
      const existingItem = await inventoryOrder
        .related('items')
        .query()
        .where('variation_id', request.variationId)
        .first()

      if (existingItem && existingItem.id !== item.id) {
        throw new Error(
          `Another item with variation ID ${request.variationId} already exists in this inventory order`
        )
      }

      item.variationId = request.variationId
    }

    if (request.supply) {
      const existingItem = await inventoryOrder
        .related('items')
        .query()
        .where('supply', request.supply)
        .andWhere('variation_id', item.variationId)
        .first()

      if (existingItem && existingItem.id !== item.id) {
        throw new Error(
          `Another item with supply type ${request.supply} and variation ID ${item.variationId} already exists in this inventory order`
        )
      }

      item.supply = request.supply
    }

    if (request.expectedAmount) {
      item.expectedAmount = request.expectedAmount || item.expectedAmount
    }
    if (inventoryOrder.status === InventoryOrderStatus.COMPLETED) {
      item.merge({
        received: request.receivedGood || item.received,
        receivedDamaged: request.receivedDamaged || item.receivedDamaged,
        receivedSemiDamaged: request.receivedSemiDamaged || item.receivedSemiDamaged,
      })
    }

    await item.save()
    logger.info('Inventory order item updated successfully')
  }

  async deleteItem(inventoryOrderId: string, itemId: number) {
    logger.info(
      `Deleting inventory order item with ID ${itemId} from inventory order ${inventoryOrderId}`
    )
    const item = await InventoryOrderItem.findOrFail(itemId)
    const inventoryOrder = await item
      .related('inventoryOrder')
      .query()
      .where('id', inventoryOrderId)
      .select('id', 'status')
      .firstOrFail()

    if (inventoryOrder.status === InventoryOrderStatus.COMPLETED) {
      throw new Error('Cannot delete item from a completed inventory order')
    }

    await item.delete()
    logger.info('Inventory order item deleted successfully')
  }
}
