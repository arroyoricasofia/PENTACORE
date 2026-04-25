import StocksService from '#services/stocks_service'
import { inject } from '@adonisjs/core'
import { Exception } from '@adonisjs/core/exceptions'
import InventoryOrdersService from '#services/inventory_orders_service'
import TransferOrder from '#models/transfer_order'
import {
  ConfirmTransferOrderRequest,
  TransferOrderCreateRequest,
  UpdateTransferOrderDetailsRequest,
  UpdateTransferOrderItemsRequest,
} from '@pentacore/validators'
import db from '@adonisjs/lucid/services/db'
import logger from '@adonisjs/core/services/logger'
import InventoryOrder from '#models/inventory_order'
import AuditService from '#services/audit_service'
import type User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'

import {
  InventoryOrderStatus,
  InventoryOrderType,
  ReceivingType,
  StockMovementTransaction,
  StockMovementReference,
  SupplyType,
} from '@pentacore/models'
@inject()
export default class TransferOrdersService {
  constructor(
    protected stocks: StocksService,
    protected inventoryOrders: InventoryOrdersService,
    protected audit: AuditService
  ) {}

  async createTransferOrder(
    request: TransferOrderCreateRequest,
    userId: string,
    actor?: User,
    ctx?: HttpContext
  ) {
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
        await this.stocks.reserveStock(
          request.fromWarehouseId,
          item.variationId,
          item.amount,
          trx,
          item.supply
        )
      }

      await trx.commit()
      logger.info('Transfer order created successfully', transferOrder)

      if (actor) {
        await this.audit.log(actor, {
          event: 'transfer_order.created',
          auditableType: 'TransferOrder',
          auditableId: transferOrder.id.toString(),
          newValues: transferOrder.toJSON(),
          ctx,
        })
      }

      return transferOrder
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }

  async confirmTransferOrder(
    orderId: string,
    request: ConfirmTransferOrderRequest,
    userId: string,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('Confirming transfer order', request)

    const inventoryOrder = await InventoryOrder.findOrFail(orderId)
    const oldValues = inventoryOrder.toJSON()
    const transferOrder = await inventoryOrder
      .related('transferOrder')
      .query()
      .select('id', 'fromWarehouseId')
      .firstOrFail()

    const trx = await db.transaction()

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
        logger.info('Transfer confirm unreserve attempt', {
          orderId,
          transferOrderId: transferOrder.id,
          fromWarehouseId: transferOrder.fromWarehouseId,
          variationId: item.variationId,
          supply: item.supply,
          expectedAmount: item.expectedAmount,
        })

        await this.stocks.unreserveStock(
          transferOrder.fromWarehouseId,
          item.variationId,
          item.expectedAmount,
          trx
        )
      }

      logger.info('reducing stocks from origin warehouse')
      const expectedItemsById = new Map(
        inventoryOrder.items.map((item) => [item.id, item] as const)
      )

      for (const item of request.items) {
        if (item.receivingType === ReceivingType.EXPECTED) {
          const orderItem = expectedItemsById.get(item.itemId)
          if (!orderItem) {
            throw new Exception('Expected item does not belong to this transfer order.', {
              status: 400,
            })
          }

          const totalReceived =
            (item.receivedGood || 0) + (item.receivedSemiDamaged || 0) + (item.receivedDamaged || 0)

          if (totalReceived > 0) {
            logger.info('Transfer confirm source deduction (expected item)', {
              orderId,
              transferOrderId: transferOrder.id,
              fromWarehouseId: transferOrder.fromWarehouseId,
              itemId: item.itemId,
              variationId: orderItem.variationId,
              expectedSupply: orderItem.supply,
              totalReceived,
              receivedGood: item.receivedGood || 0,
              receivedSemiDamaged: item.receivedSemiDamaged || 0,
              receivedDamaged: item.receivedDamaged || 0,
            })

            await this.stocks.updateStock(
              transferOrder.fromWarehouseId,
              orderItem.variationId,
              -totalReceived,
              orderItem.supply,
              StockMovementTransaction.TRANSFER,
              StockMovementReference.TransferOrder,
              transferOrder.id.toString(),
              trx
            )
          }

          continue
        }

        // Unexpected items are not reserved; deduct directly by entered received buckets.
        if (item.receivedGood && item.receivedGood > 0) {
          logger.info('Transfer confirm source deduction (unexpected item)', {
            orderId,
            transferOrderId: transferOrder.id,
            fromWarehouseId: transferOrder.fromWarehouseId,
            variationId: item.variationId,
            supply: SupplyType.GOOD,
            quantity: item.receivedGood,
          })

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
          logger.info('Transfer confirm source deduction (unexpected item)', {
            orderId,
            transferOrderId: transferOrder.id,
            fromWarehouseId: transferOrder.fromWarehouseId,
            variationId: item.variationId,
            supply: SupplyType.SEMI_DAMAGED,
            quantity: item.receivedSemiDamaged,
          })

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
          logger.info('Transfer confirm source deduction (unexpected item)', {
            orderId,
            transferOrderId: transferOrder.id,
            fromWarehouseId: transferOrder.fromWarehouseId,
            variationId: item.variationId,
            supply: SupplyType.DAMAGED,
            quantity: item.receivedDamaged,
          })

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

      if (actor) {
        await this.audit.log(actor, {
          event: 'transfer_order.confirmed',
          auditableType: 'TransferOrder',
          auditableId: transferOrder.id.toString(),
          oldValues,
          newValues: transferOrder.toJSON(),
          ctx,
        })
      }

      return true
    } catch (error) {
      logger.error('Error confirming transfer order:', error)
      await trx.rollback()
      throw error
    }
  }

  async updateTransferOrderDetails(
    inventoryOrderId: string,
    request: UpdateTransferOrderDetailsRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    const startedAt = Date.now()
    logger.info('Transfer order details update requested', {
      inventoryOrderId,
      newFromWarehouseId: request.fromWarehouseId,
      newExpectedDeliveryDate: request.expectedDeliveryDate,
    })

    const inventoryOrder = await InventoryOrder.findOrFail(inventoryOrderId)
    const oldValues = inventoryOrder.toJSON()

    if (inventoryOrder.status !== InventoryOrderStatus.PENDING) {
      throw new Exception('Only pending transfer orders can be updated.', { status: 400 })
    }

    const trx = await db.transaction()

    try {
      const transferOrder = await inventoryOrder
        .related('transferOrder')
        .query()
        .select('id', 'fromWarehouseId')
        .firstOrFail()

      const oldWarehouseId = transferOrder.fromWarehouseId
      const isWarehouseChanging = oldWarehouseId !== request.fromWarehouseId

      if (isWarehouseChanging) {
        logger.info('Transfer order source warehouse changing, validating stock', {
          oldWarehouseId,
          newWarehouseId: request.fromWarehouseId,
        })

        await inventoryOrder.load('items')

        // Validate that the new warehouse has sufficient stock for all items
        for (const item of inventoryOrder.items) {
          await this.stocks.reserveStock(
            request.fromWarehouseId,
            item.variationId,
            item.expectedAmount,
            trx,
            item.supply
          )
        }

        // Unreserve from the old warehouse
        for (const item of inventoryOrder.items) {
          await this.stocks.unreserveStock(
            oldWarehouseId,
            item.variationId,
            item.expectedAmount,
            trx
          )
        }

        transferOrder.fromWarehouseId = request.fromWarehouseId
        transferOrder.useTransaction(trx)
        await transferOrder.save()
      }

      inventoryOrder.expectedDeliveryDate = request.expectedDeliveryDate
      if (request.note !== undefined) {
        inventoryOrder.note = request.note
      }
      inventoryOrder.useTransaction(trx)
      await inventoryOrder.save()

      await trx.commit()
      logger.info('Transfer order details updated successfully', {
        inventoryOrderId,
        warehouseChanged: isWarehouseChanging,
        durationMs: Date.now() - startedAt,
      })

      if (actor) {
        await this.audit.log(actor, {
          event: 'transfer_order.updated',
          auditableType: 'InventoryOrder',
          auditableId: inventoryOrder.id,
          oldValues,
          newValues: inventoryOrder.toJSON(),
          ctx,
        })
      }

      return inventoryOrder
    } catch (error) {
      logger.error('Transfer order details update failed, rolling back', {
        inventoryOrderId,
        error,
      })
      await trx.rollback()
      throw error
    }
  }

  async updateTransferOrderItems(
    inventoryOrderId: string,
    request: UpdateTransferOrderItemsRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    const startedAt = Date.now()
    logger.info('Transfer order items update requested', {
      inventoryOrderId,
      newItemCount: request.items.length,
    })

    const uniquePairs = new Set<string>()
    for (const item of request.items) {
      const pair = `${item.variationId}-${item.supply}`
      if (uniquePairs.has(pair)) {
        throw new Exception(
          `Duplicate items detected: multiple entries for identical product and supply types are not allowed.`,
          { status: 400 }
        )
      }
      uniquePairs.add(pair)
    }

    const inventoryOrder = await InventoryOrder.findOrFail(inventoryOrderId)
    const oldValues = inventoryOrder.toJSON()

    if (inventoryOrder.status !== InventoryOrderStatus.PENDING) {
      throw new Exception('Only pending transfer orders can have their items updated.', {
        status: 400,
      })
    }

    const trx = await db.transaction()

    try {
      const transferOrder = await inventoryOrder
        .related('transferOrder')
        .query()
        .select('id', 'fromWarehouseId')
        .firstOrFail()

      await inventoryOrder.load('items')
      const fromWarehouseId = transferOrder.fromWarehouseId

      // 1. Unreserve all existing items from the origin warehouse
      for (const item of inventoryOrder.items) {
        await this.stocks.unreserveStock(
          fromWarehouseId,
          item.variationId,
          item.expectedAmount,
          trx
        )
      }

      // 2. Delete all existing items
      await inventoryOrder.useTransaction(trx).related('items').query().delete()

      // 3. Insert new items and reserve stock
      for (const item of request.items) {
        await inventoryOrder.related('items').create(
          {
            variationId: item.variationId,
            supply: item.supply,
            expectedAmount: item.amount,
          },
          { client: trx }
        )

        await this.stocks.reserveStock(
          fromWarehouseId,
          item.variationId,
          item.amount,
          trx,
          item.supply
        )
      }

      await trx.commit()
      logger.info('Transfer order items updated successfully', {
        inventoryOrderId,
        durationMs: Date.now() - startedAt,
      })

      if (actor) {
        await this.audit.log(actor, {
          event: 'transfer_order.items_updated',
          auditableType: 'InventoryOrder',
          auditableId: inventoryOrder.id,
          oldValues,
          newValues: inventoryOrder.toJSON(),
          ctx,
        })
      }

      return inventoryOrder
    } catch (error) {
      logger.error('Transfer order items update failed, rolling back', {
        inventoryOrderId,
        error,
      })
      await trx.rollback()
      throw error
    }
  }
}
