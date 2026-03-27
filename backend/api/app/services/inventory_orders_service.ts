import { inject } from '@adonisjs/core'
import { Exception } from '@adonisjs/core/exceptions'
import { DateTime } from 'luxon'
import StocksService from '#services/stocks_service'
import {
  ConfirmInventoryOrderItem,
  InventoryOrderIndexRequest,
  InventoryOrderItemRequest,
} from '@pentacore/validators'
import {
  InventoryOrderStatus,
  InventoryOrderType,
  ReceivingType,
  StockMovementReference,
  StockMovementTransaction,
  SupplyType,
} from '@pentacore/models'
import { TransactionClientContract } from '@adonisjs/lucid/types/database'
import logger from '@adonisjs/core/services/logger'
import db from '@adonisjs/lucid/services/db'
import InventoryOrder from '#models/inventory_order'
import InventoryOrderItem from '#models/inventory_order_item'
import { BatchSource } from '#services/warehouse_stock_batch_service'

@inject()
export default class InventoryOrdersService {
  constructor(protected stocks: StocksService) {}
  async inventoryOrdersIndex(request: InventoryOrderIndexRequest) {
    logger.info('Fetching inventory orders with filters:', request)
    const query = InventoryOrder.query()
    const pageSize = 20
    query
      .orderByRaw(
        `
        CASE status
          WHEN 'pending' THEN 1
          WHEN 'shipped' THEN 2
          WHEN 'completed' THEN 3
          WHEN 'cancelled' THEN 4
          ELSE 5
        END ASC
      `
      )
      .orderBy('created_at', 'desc')

    if (request.type) {
      query.where('type', request.type)
    }
    if (request.status) {
      query.where('status', request.status)
    }
    if (request.warehouseId) {
      query.where('warehouseId', request.warehouseId)
    }

    if (request.from) {
      query.where('created_at', '>=', request.from)
    }
    if (request.to) {
      query.where('created_at', '<=', request.to)
    }

    try {
      const orders = await query
        .preload('warehouse')
        .preload('purchaseOrder', (poQuery) => {
          poQuery.preload('supplier')
        })
        .preload('transferOrder', (toQuery) => {
          toQuery.preload('fromWarehouse')
        })
        .paginate(request.page, pageSize)

      logger.info('Inventory orders fetched successfully')
      return orders
    } catch (error) {
      logger.error('Error fetching inventory orders:', error)
      throw error
    }
  }

  async createInventoryOrder(
    createdBy: string,
    type: InventoryOrderType,
    expectedDeliveryDate: Date,
    items: InventoryOrderItemRequest[],
    name: string | undefined = undefined,
    note?: string,
    warehouseId?: string,
    transaction?: TransactionClientContract
  ) {
    logger.info(
      `Creating inventory order ${name || ''} of type ${type} with expected delivery date ${expectedDeliveryDate} and items:`,
      items
    )

    if (type === InventoryOrderType.TRANSFER) {
      name = `TO-${DateTime.now().toFormat('yyyyMMdd-HHmmss')}`
    } else if (type === InventoryOrderType.PURCHASE && !name) {
      throw new Exception('A Proforma Invoice Number is required for Purchase Orders.', {
        status: 400,
      })
    }

    if (name) {
      const existing = await InventoryOrder.findBy('name', name, { client: transaction })
      if (existing) {
        throw new Exception(
          type === InventoryOrderType.TRANSFER
            ? 'A transfer order with this auto-generated name already exists. Please try submitting again.'
            : `An order with the Proforma Invoice Number '${name}' already exists. Please use a unique number.`,
          { status: 409 }
        )
      }
    }

    const trx = transaction || (await db.transaction())

    const order = await InventoryOrder.create(
      {
        type,
        status: InventoryOrderStatus.PENDING,
        expectedDeliveryDate,
        warehouseId,
        name,
        note,
        createdBy,
      },
      { client: trx }
    )

    try {
      const itemsData = items.map((item) => ({
        variationId: item.variationId,
        supply: item.supply,
        expectedAmount: item.amount,
      }))

      await order.useTransaction(trx).related('items').createMany(itemsData)

      if (!transaction) {
        await trx.commit()
      }
    } catch (error) {
      logger.error('Error creating inventory order:', error)
      if (!transaction) {
        await trx.rollback()
      }
      throw error
    }

    logger.info('Inventory order created successfully with ID:', order.id)
    return order
  }

  async confirmInventoryOrder(
    inventoryOrderId: string,
    userId: string,
    items: ConfirmInventoryOrderItem[],
    transactionType: StockMovementTransaction,
    referenceType: StockMovementReference,
    referenceId: string,
    staff?: string[],
    note?: string,
    transaction?: TransactionClientContract
  ) {
    logger.info('Confirming inventory order with items:', items)
    const trx = transaction || (await db.transaction())

    const order = await InventoryOrder.findOrFail(inventoryOrderId)
    try {
      if (order.type === InventoryOrderType.PURCHASE) {
        await order.load('purchaseOrder')
      } else {
        await order.load('transferOrder')
      }

      const source: BatchSource =
        order.type === InventoryOrderType.PURCHASE
          ? { supplierId: order.purchaseOrder.supplierId }
          : { sourceWarehouseId: order.transferOrder.fromWarehouseId }

      const expectedItems = items.filter(
        (
          item
        ): item is Extract<ConfirmInventoryOrderItem, { receivingType: ReceivingType.EXPECTED }> =>
          item.receivingType === ReceivingType.EXPECTED
      )

      const unexpectedItems = items.filter(
        (
          item
        ): item is Extract<
          ConfirmInventoryOrderItem,
          { receivingType: ReceivingType.UNEXPECTED }
        > => item.receivingType === ReceivingType.UNEXPECTED
      )

      if (note) {
        order.useTransaction(trx).note = note
      }
      if (staff) {
        order.related('staff').sync(staff, false, trx)
      }
      order.useTransaction(trx).verifiedBy = userId

      const stockUpdates: Array<{
        variationId: number
        quantity: number
        supply: SupplyType
      }> = []

      for (const item of expectedItems) {
        const orderItem = await InventoryOrderItem.findOrFail(item.itemId)

        orderItem.useTransaction(trx).merge({
          received: item.receivedGood || 0,
          receivedDamaged: item.receivedDamaged || 0,
          receivedSemiDamaged: item.receivedSemiDamaged || 0,
        })
        await orderItem.save()

        if (item.receivedGood) {
          stockUpdates.push({
            variationId: orderItem.variationId,
            quantity: item.receivedGood,
            supply: SupplyType.GOOD,
          })
        }
        if (item.receivedSemiDamaged) {
          stockUpdates.push({
            variationId: orderItem.variationId,
            quantity: item.receivedSemiDamaged,
            supply: SupplyType.SEMI_DAMAGED,
          })
        }
        if (item.receivedDamaged) {
          stockUpdates.push({
            variationId: orderItem.variationId,
            quantity: item.receivedDamaged,
            supply: SupplyType.DAMAGED,
          })
        }
      }

      if (unexpectedItems.length > 0) {
        const unexpectedItemsData = unexpectedItems.map((item) => ({
          variationId: item.variationId,
          expectedAmount: 0,
          received: item.receivedGood || 0,
          receivedDamaged: item.receivedDamaged || 0,
          receivedSemiDamaged: item.receivedSemiDamaged || 0,
        }))
        await order.useTransaction(trx).related('items').createMany(unexpectedItemsData)

        for (const item of unexpectedItems) {
          if (item.receivedGood) {
            stockUpdates.push({
              variationId: item.variationId,
              quantity: item.receivedGood,
              supply: SupplyType.GOOD,
            })
          }
          if (item.receivedSemiDamaged) {
            stockUpdates.push({
              variationId: item.variationId,
              quantity: item.receivedSemiDamaged,
              supply: SupplyType.SEMI_DAMAGED,
            })
          }
          if (item.receivedDamaged) {
            stockUpdates.push({
              variationId: item.variationId,
              quantity: item.receivedDamaged,
              supply: SupplyType.DAMAGED,
            })
          }
        }
      }

      for (const update of stockUpdates) {
        await this.stocks.updateStock(
          order.warehouseId,
          update.variationId,
          update.quantity,
          update.supply,
          transactionType,
          referenceType,
          referenceId,
          trx,
          source
        )
      }

      order.useTransaction(trx).status = InventoryOrderStatus.COMPLETED
      await order.save()

      if (!transaction) {
        await trx.commit()
      }
    } catch (error) {
      logger.error('Error confirming inventory order:', error)
      if (!transaction) {
        await trx.rollback()
      }
      throw error
    }

    logger.info('Inventory order confirmed successfully')
  }

  async getInventoryOrder(inventoryOrderId: string) {
    logger.info(`Fetching details for inventory order ID: ${inventoryOrderId}`)
    try {
      const order = await InventoryOrder.query()
        .where('id', inventoryOrderId)
        .preload('variations')
        .preload('staff')
        .firstOrFail()

      if (order.type === InventoryOrderType.TRANSFER) {
        await order.load('transferOrder')
      } else if (order.type === InventoryOrderType.PURCHASE) {
        await order.load('purchaseOrder')
      }

      logger.info('Inventory order details fetched successfully:', order)
      return order
    } catch (error) {
      logger.error(`Error fetching inventory order details for ID ${inventoryOrderId}:`, error)
      throw error
    }
  }

  async deleteInventoryOrder(inventoryOrderId: string) {
    logger.info(`Deleting inventory order with ID: ${inventoryOrderId}`)
    const order = await InventoryOrder.findOrFail(inventoryOrderId)

    if (order.status === InventoryOrderStatus.COMPLETED) {
      throw new Error('Cannot delete a completed inventory order')
    }

    const trx = await db.transaction()

    try {
      if (order.type === InventoryOrderType.TRANSFER) {
        const transferOrder = await order
          .related('transferOrder')
          .query()
          .select('id', 'fromWarehouseId')
          .firstOrFail()

        await order.load('items')

        logger.info('Unreserving stock from origin warehouse before cancellation')
        for (const item of order.items) {
          await this.stocks.unreserveStock(
            transferOrder.fromWarehouseId,
            item.variationId,
            item.expectedAmount,
            trx
          )
        }
      }

      await order.useTransaction(trx).delete()
      await trx.commit()
      logger.info(`Inventory order with ID ${inventoryOrderId} deleted successfully`)
    } catch (error) {
      await trx.rollback()
      logger.error(`Error deleting inventory order with ID ${inventoryOrderId}:`, error)
      throw error
    }
  }
}
