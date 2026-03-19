import StocksService from '#services/stocks_service'
import { inject } from '@adonisjs/core'
import InventoryOrdersService from '#services/inventory_orders_service'
import TransferOrder from '#models/transfer_order'
import { ConfirmTransferOrderRequest, TransferOrderCreateRequest } from '@pentacore/validators'
import db from '@adonisjs/lucid/services/db'
import logger from '@adonisjs/core/services/logger'
import InventoryOrder from '#models/inventory_order'
import { normalizeConfirmItems } from '#helpers/normalize_confirm_inventory_order_items'

import {
  InventoryOrderType,
  StockMovementTransaction,
  StockMovementReference,
  SupplyType,
} from '@pentacore/models'
@inject()
export default class TransferOrdersService {
  constructor(
    protected stocks: StocksService,
    protected inventoryOrders: InventoryOrdersService
  ) {}

  async createTransferOrder(request: TransferOrderCreateRequest, userId: string) {
    logger.info('Creating transfer order', request)
    const trx = await db.transaction()

    try {
      const order = await this.inventoryOrders.createInventoryOrder(
        userId,
        InventoryOrderType.TRANSFER,
        request.expectedDeliveryDate,
        request.items,
        request.name,
        request.note,
        request.warehouseId,
        trx
      )

      const transferOrder = await TransferOrder.create(
        {
          inventoryOrderId: order.id,
          fromWarehouseId: request.fromWarehouseId,
        },
        { client: trx }
      )

      logger.info('Reserving stock from origin warehouse')
      for (const item of request.items) {
        await this.stocks.reserveStock(request.fromWarehouseId, item.variationId, item.amount, trx)
      }

      await trx.commit()
      logger.info('Transfer order created successfully', transferOrder)
      return transferOrder
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }

  async confirmTransferOrder(
    orderId: string,
    request: ConfirmTransferOrderRequest,
    userId: string
  ) {
    logger.info('Confirming transfer order', request)
    const trx = await db.transaction()
    const inventoryOrder = await InventoryOrder.findOrFail(orderId)
    const transferOrder = await inventoryOrder
      .related('transferOrder')
      .query()
      .select('id', 'fromWarehouseId')
      .firstOrFail()

    try {
      await this.inventoryOrders.confirmInventoryOrder(
        orderId,
        userId,
        request.items,
        StockMovementTransaction.TRANSFER,
        StockMovementReference.TransferOrder,
        transferOrder.id.toString(),
        request.staff,
        request.note,
        trx
      )

      logger.info('unreserving stock from origin warehouse')
      await inventoryOrder.load('items')
      for (const item of inventoryOrder.items) {
        await this.stocks.unreserveStock(
          transferOrder.fromWarehouseId,
          item.variationId,
          item.expectedAmount,
          trx
        )
      }

      logger.info('reducing stocks from origin warehouse')
      const items = await normalizeConfirmItems(request.items)
      for (const item of items) {
        if (item.receivedGood && item.receivedGood > 0) {
          await this.stocks.updateStock(
            transferOrder.fromWarehouseId,
            item.variationId,
            -item.receivedGood,
            SupplyType.GOOD,
            StockMovementTransaction.TRANSFER,
            StockMovementReference.TransferOrder,
            transferOrder.id.toString(),
            trx
          )
        }

        if (item.receivedSemiDamaged && item.receivedSemiDamaged > 0) {
          await this.stocks.updateStock(
            transferOrder.fromWarehouseId,
            item.variationId,
            -item.receivedSemiDamaged,
            SupplyType.SEMI_DAMAGED,
            StockMovementTransaction.TRANSFER,
            StockMovementReference.TransferOrder,
            transferOrder.id.toString(),
            trx
          )
        }

        if (item.receivedDamaged && item.receivedDamaged > 0) {
          await this.stocks.updateStock(
            transferOrder.fromWarehouseId,
            item.variationId,
            -item.receivedDamaged,
            SupplyType.DAMAGED,
            StockMovementTransaction.TRANSFER,
            StockMovementReference.TransferOrder,
            transferOrder.id.toString(),
            trx
          )
        }
      }

      await trx.commit()
      logger.info('Transfer order confirmed successfully')
      return true
    } catch (error) {
      logger.error('Error confirming transfer order:', error)
      await trx.rollback()
      throw error
    }
  }

  async updateSourceWarehouse(InventoryOrderId: string, newWarehouseId: string) {
    logger.info(`Changing transfer order ${InventoryOrderId} warehouse to ${newWarehouseId}`)
    const inventoryOrder = await InventoryOrder.findOrFail(InventoryOrderId)
    const transferOrder = await inventoryOrder
      .related('transferOrder')
      .query()
      .select('id', 'fromWarehouseId')
      .firstOrFail()

    transferOrder.fromWarehouseId = newWarehouseId
    await transferOrder.save()

    logger.info(`Transfer order ${InventoryOrderId} warehouse changed successfully`)
    return transferOrder
  }
}
