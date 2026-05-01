import { inject } from '@adonisjs/core'
import { Exception } from '@adonisjs/core/exceptions'
import { DateTime } from 'luxon'
import StocksService from '#services/stocks_service'
import FulfillmentService from '#services/fulfillment_service'
import {
  ConfirmInventoryOrderItem,
  InventoryOrderIndexRequest,
  InventoryOrderItemRequest,
} from '@pentacore/validators'
import {
  InventoryOrderStatus,
  InventoryOrderType,
  ReceivingStatus,
  ReceivingType,
  StockMovementReference,
  StockMovementTransaction,
  SupplyType,
  WarehouseScope,
} from '@pentacore/models'
import { TransactionClientContract } from '@adonisjs/lucid/types/database'
import logger from '@adonisjs/core/services/logger'
import User from '#models/user'
import db from '@adonisjs/lucid/services/db'
import InventoryOrder from '#models/inventory_order'
import InventoryOrderItem from '#models/inventory_order_item'
import { BatchSource } from '#services/warehouse_stock_batch_service'
import AuditService from '#services/audit_service'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export default class InventoryOrdersService {
  constructor(
    protected stocks: StocksService,
    protected fulfillment: FulfillmentService,
    protected audit: AuditService
  ) {}
  async inventoryOrdersIndex(request: InventoryOrderIndexRequest, user: User) {
    logger.info('Fetching inventory orders with filters:', { ...request, userId: user.id })
    const query = InventoryOrder.query()

    const isRestricted = user.warehouseScope === WarehouseScope.SPECIFIC
    const allowedIds = (((user as any).warehouses as { id: string }[]) ?? []).map((w) => w.id)

    if (isRestricted) {
      if (request.warehouseId) {
        if (!allowedIds.includes(request.warehouseId)) {
          throw new Error('Access denied to requested warehouse')
        }
        query.where('warehouse_id', request.warehouseId)
      } else {
        query.whereIn('warehouse_id', allowedIds)
      }
    } else if (request.warehouseId) {
      query.where('warehouse_id', request.warehouseId)
    }

    const pageSize = request.pageSize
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
      if (Array.isArray(request.status)) {
        query.whereIn('status', request.status)
      } else {
        query.where('status', request.status)
      }
    }
    if (request.name) {
      query.whereILike('name', `%${request.name}%`)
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
        .preload('purchaseOrder')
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

  async getPendingCount(user: User): Promise<number> {
    const query = InventoryOrder.query().where('status', InventoryOrderStatus.PENDING)

    if (user.warehouseScope === WarehouseScope.SPECIFIC) {
      const allowedIds = (((user as any).warehouses as { id: string }[]) ?? []).map((w) => w.id)
      query.whereIn('warehouse_id', allowedIds)
    }

    const result = await query.count('* as total').first()
    return Number(result?.$extras.total ?? 0)
  }

  async createInventoryOrder(
    createdBy: string,
    type: InventoryOrderType,
    expectedDeliveryDate: Date,
    items: InventoryOrderItemRequest[],
    name: string | undefined = undefined,
    note?: string,
    warehouseId?: string,
    transaction?: TransactionClientContract,
    actor?: User,
    ctx?: HttpContext
  ) {
    const startedAt = Date.now()
    const ownsTransaction = !transaction

    logger.info('Inventory order create requested', {
      createdBy,
      type,
      expectedDeliveryDate,
      warehouseId,
      itemCount: items.length,
      hasName: Boolean(name),
      hasNote: Boolean(note),
      ownsTransaction,
    })

    if (type === InventoryOrderType.TRANSFER) {
      name = `TO-${DateTime.now().toFormat('yyyyMMdd-HHmmss')}`
      logger.info('Inventory order create generated transfer name', { name })
    } else if (type === InventoryOrderType.PURCHASE && !name) {
      logger.error('Inventory order create rejected: purchase order missing name', {
        createdBy,
        warehouseId,
      })
      throw new Exception('A Proforma Invoice Number is required for Purchase Orders.', {
        status: 400,
      })
    }

    if (name) {
      logger.info('Inventory order create checking name uniqueness', { name, type })
      const existing = await InventoryOrder.findBy('name', name, { client: transaction })
      if (existing) {
        logger.error('Inventory order create rejected: duplicate name', {
          name,
          type,
          existingOrderId: existing.id,
        })
        throw new Exception(
          type === InventoryOrderType.TRANSFER
            ? 'A transfer order with this auto-generated name already exists. Please try submitting again.'
            : `An order with the Proforma Invoice Number '${name}' already exists. Please use a unique number.`,
          { status: 409 }
        )
      }
    }

    const trx = transaction || (await db.transaction())
    logger.info('Inventory order create transaction ready', {
      ownsTransaction,
      createdBy,
      type,
    })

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

    logger.info('Inventory order header persisted', {
      inventoryOrderId: order.id,
      type,
      status: order.status,
      warehouseId,
    })

    try {
      // Validate unique variationId + supply pairs
      const uniquePairs = new Set<string>()
      for (const item of items) {
        const pair = `${item.variationId}-${item.supply}`
        if (uniquePairs.has(pair)) {
          throw new Exception(
            `Duplicate items detected: multiple entries for identical product and supply types are not allowed.`,
            { status: 400 }
          )
        }
        uniquePairs.add(pair)
      }

      const itemsData = items.map((item) => ({
        variationId: item.variationId,
        supply: item.supply,
        expectedAmount: item.amount,
      }))

      logger.info('Inventory order items mapped for insert', {
        inventoryOrderId: order.id,
        itemCount: itemsData.length,
      })

      await order.useTransaction(trx).related('items').createMany(itemsData)
      logger.info('Inventory order items persisted', {
        inventoryOrderId: order.id,
        itemCount: itemsData.length,
      })

      if (ownsTransaction) {
        logger.info('Inventory order create committing owned transaction', {
          inventoryOrderId: order.id,
        })
        await trx.commit()
        logger.info('Inventory order create transaction committed', {
          inventoryOrderId: order.id,
          durationMs: Date.now() - startedAt,
        })
      }
    } catch (error) {
      logger.error('Inventory order create failed', {
        createdBy,
        inventoryOrderId: order.id,
        type,
        warehouseId,
        itemCount: items.length,
        ownsTransaction,
        error,
      })

      if (ownsTransaction) {
        logger.info('Inventory order create rolling back owned transaction', {
          inventoryOrderId: order.id,
        })
        await trx.rollback()
        logger.info('Inventory order create transaction rolled back', {
          inventoryOrderId: order.id,
          durationMs: Date.now() - startedAt,
        })
      }
      throw error
    }

    logger.info('Inventory order create completed', {
      inventoryOrderId: order.id,
      durationMs: Date.now() - startedAt,
    })

    if (actor) {
      await this.audit.log(actor, {
        event: 'inventory_order.created',
        auditableType: 'InventoryOrder',
        auditableId: order.id,
        newValues: order.toJSON(),
        ctx,
      })
    }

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
    transaction?: TransactionClientContract,
    actor?: User,
    ctx?: HttpContext
  ) {
    const startedAt = Date.now()
    const ownsTransaction = !transaction

    logger.info('Inventory order confirm requested', {
      inventoryOrderId,
      userId,
      itemCount: items.length,
      transactionType,
      referenceType,
      referenceId,
      hasStaff: Boolean(staff?.length),
      hasNote: Boolean(note),
      ownsTransaction,
    })

    const trx = transaction || (await db.transaction())
    logger.info('Inventory order confirm transaction ready', {
      inventoryOrderId,
      ownsTransaction,
    })

    const order = await InventoryOrder.findOrFail(inventoryOrderId)
    const oldValues = order.toJSON()
    try {
      if (order.type === InventoryOrderType.PURCHASE) {
        await order.load('purchaseOrder')
      } else {
        await order.load('transferOrder')
      }
      await order.load('items')

      const source: BatchSource =
        order.type === InventoryOrderType.PURCHASE
          ? { supplierId: null }
          : { sourceWarehouseId: order.transferOrder.fromWarehouseId }

      logger.info('Inventory order confirm loaded source context', {
        inventoryOrderId,
        orderType: order.type,
        warehouseId: order.warehouseId,
        source,
      })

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

      logger.info('Inventory order confirm split items by receiving type', {
        inventoryOrderId,
        expectedItemCount: expectedItems.length,
        unexpectedItemCount: unexpectedItems.length,
      })

      if (note) {
        order.useTransaction(trx).note = note
      }
      if (staff && staff.length > 0) {
        await order.useTransaction(trx).related('staff').sync(staff, false)
      }
      order.useTransaction(trx).verifiedBy = userId
      order.useTransaction(trx).completedAt = DateTime.now()

      const stockUpdates: Array<{
        variationId: number
        quantity: number
        supply: SupplyType
      }> = []

      for (const item of expectedItems) {
        const orderItem = await InventoryOrderItem.findOrFail(item.itemId, { client: trx })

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
          supply: SupplyType.GOOD,
          received: item.receivedGood || 0,
          receivedDamaged: item.receivedDamaged || 0,
          receivedSemiDamaged: item.receivedSemiDamaged || 0,
        }))
        await order.useTransaction(trx).related('items').createMany(unexpectedItemsData)

        logger.info('Inventory order confirm persisted unexpected items', {
          inventoryOrderId,
          unexpectedItemCount: unexpectedItemsData.length,
        })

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

      logger.info('Inventory order confirm prepared stock updates', {
        inventoryOrderId,
        stockUpdateCount: stockUpdates.length,
      })

      for (const update of stockUpdates) {
        logger.info('Inventory order confirm executing stock update', {
          inventoryOrderId,
          warehouseId: order.warehouseId,
          variationId: update.variationId,
          quantity: update.quantity,
          supply: update.supply,
          transactionType,
          referenceType,
          referenceId,
          source,
        })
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

      logger.info('Inventory order confirm stock updates applied', {
        inventoryOrderId,
        stockUpdateCount: stockUpdates.length,
      })

      // Trigger FIFO allocation for each variation that received "good" stock
      if (order.warehouseId) {
        const goodVariationIds = new Set(
          stockUpdates
            .filter((u) => u.supply === SupplyType.GOOD && u.quantity > 0)
            .map((u) => u.variationId)
        )
        for (const variationId of goodVariationIds) {
          logger.info('Inventory order confirm triggering FIFO allocation', {
            inventoryOrderId,
            warehouseId: order.warehouseId,
            variationId,
          })
          await this.fulfillment.processAllocations(order.warehouseId, variationId, trx)
        }
        logger.info('Inventory order confirm FIFO allocation triggered', {
          inventoryOrderId,
          variationIds: [...goodVariationIds],
        })
      }

      // ── Calculate Receiving Status ──────────────────────────────
      const receivingStatus = this.calculateReceivingStatus(order, items)
      logger.info('Inventory order confirm calculated receiving status', {
        inventoryOrderId,
        receivingStatus,
      })

      order.useTransaction(trx).receivingStatus = receivingStatus
      order.useTransaction(trx).status = InventoryOrderStatus.COMPLETED
      await order.save()

      if (ownsTransaction) {
        logger.info('Inventory order confirm committing owned transaction', { inventoryOrderId })
        await trx.commit()
        logger.info('Inventory order confirm transaction committed', {
          inventoryOrderId,
          durationMs: Date.now() - startedAt,
        })
      }

      if (actor) {
        await this.audit.log(actor, {
          event: 'inventory_order.confirmed',
          auditableType: 'InventoryOrder',
          auditableId: order.id,
          oldValues,
          newValues: order.toJSON(),
          ctx,
        })
      }
    } catch (error) {
      logger.error('Inventory order confirm failed', {
        inventoryOrderId,
        userId,
        itemCount: items.length,
        transactionType,
        referenceType,
        referenceId,
        ownsTransaction,
        error,
      })

      if (ownsTransaction) {
        logger.info('Inventory order confirm rolling back owned transaction', {
          inventoryOrderId,
        })
        await trx.rollback()
        logger.info('Inventory order confirm transaction rolled back', {
          inventoryOrderId,
          durationMs: Date.now() - startedAt,
        })
      }
      throw error
    }

    logger.info('Inventory order confirm completed', {
      inventoryOrderId,
      durationMs: Date.now() - startedAt,
    })
  }

  async getInventoryOrder(inventoryOrderId: string) {
    logger.info(`[getInventoryOrder] Starting fetch for ID: ${inventoryOrderId}`)
    try {
      const order = await InventoryOrder.find(inventoryOrderId)
      if (!order) {
        logger.warn(`[getInventoryOrder] Order not found: ${inventoryOrderId}`)
        return null
      }

      logger.info(`[getInventoryOrder] Base order found, loading items and warehouse...`)
      await order.load('warehouse')
      await order.load('items', (itemsQuery) => {
        itemsQuery.preload('variation', (vQuery) => {
          vQuery.preload('product')
        })
      })

      logger.info(`[getInventoryOrder] Items loaded, loading purchaseOrder...`)
      await order.load('purchaseOrder')

      logger.info(`[getInventoryOrder] purchaseOrder loaded, loading transferOrder...`)
      await order.load('transferOrder', (toQuery) => {
        toQuery.preload('fromWarehouse')
      })

      logger.info(`[getInventoryOrder] transferOrder loaded, loading staff...`)
      await order.load('staff')

      logger.info(`[getInventoryOrder] All relations loaded for order ID: ${inventoryOrderId}`)
      return order
    } catch (error) {
      logger.error(`[getInventoryOrder] Fatal error for ID ${inventoryOrderId}:`, error)
      throw error
    }
  }

  async deleteInventoryOrder(inventoryOrderId: string, actor?: User, ctx?: HttpContext) {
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
          const unreserved = await this.stocks.unreserveStock(
            transferOrder.fromWarehouseId,
            item.variationId,
            item.expectedAmount,
            trx,
            { allowPartial: true }
          )

          logger.info('Transfer cancellation unreserve result', {
            inventoryOrderId,
            fromWarehouseId: transferOrder.fromWarehouseId,
            variationId: item.variationId,
            supply: item.supply,
            requestedUnreserve: item.expectedAmount,
            actualUnreserved: unreserved,
          })
        }
      }

      await order.useTransaction(trx).delete()
      await trx.commit()
      logger.info(`Inventory order with ID ${inventoryOrderId} deleted successfully`)

      if (actor) {
        await this.audit.log(actor, {
          event: 'inventory_order.deleted',
          auditableType: 'InventoryOrder',
          auditableId: inventoryOrderId,
          oldValues: order.toJSON(),
          ctx,
        })
      }
    } catch (error) {
      await trx.rollback()
      logger.error(`Error deleting inventory order with ID ${inventoryOrderId}:`, error)
      throw error
    }
  }

  /**
   * Evaluates the outcome of a receiving process.
   *
   * For **Purchase Orders**, any damaged or semi-damaged receipt is unexpected
   * because suppliers are expected to ship only good stock.
   *
   * For **Transfer Orders**, damage is only "unexpected" if the received
   * damaged/semi-damaged quantities exceed what was originally shipped under
   * those supply types. This allows intentional transfers of damaged goods
   * without falsely flagging the receipt.
   */
  private calculateReceivingStatus(
    order: InstanceType<typeof InventoryOrder>,
    confirmItems: ConfirmInventoryOrderItem[]
  ): ReceivingStatus {
    // Load the original order items that were persisted at creation time.
    // At this point in the flow they are already loaded on the order.
    const originalItems = order.items || []

    // Build expected totals per variation from the original order items.
    // Each original item has: variationId, expectedAmount, supply (SupplyType).
    let totalExpected = 0
    let expectedDamaged = 0
    let expectedSemiDamaged = 0

    for (const item of originalItems) {
      totalExpected += item.expectedAmount

      if (order.type === InventoryOrderType.TRANSFER) {
        // For TOs, the supply type tells us what condition was intentionally shipped.
        if (item.supply === SupplyType.DAMAGED) {
          expectedDamaged += item.expectedAmount
        } else if (item.supply === SupplyType.SEMI_DAMAGED) {
          expectedSemiDamaged += item.expectedAmount
        }
      }
      // For POs, expectedDamaged and expectedSemiDamaged stay at 0.
    }

    // Calculate totals from the confirmation payload (what was actually received).
    let totalReceived = 0
    let receivedDamaged = 0
    let receivedSemiDamaged = 0

    for (const item of confirmItems) {
      const good = item.receivedGood || 0
      const damaged = item.receivedDamaged || 0
      const semiDamaged = item.receivedSemiDamaged || 0
      totalReceived += good + damaged + semiDamaged
      receivedDamaged += damaged
      receivedSemiDamaged += semiDamaged
    }

    // Determine flags.
    const unexpectedDamage =
      Math.max(0, receivedDamaged - expectedDamaged) +
      Math.max(0, receivedSemiDamaged - expectedSemiDamaged)

    const hasShortage = totalReceived < totalExpected
    const hasOverage = totalReceived > totalExpected
    const hasDamage = unexpectedDamage > 0

    logger.info('Inventory order receiving status evaluation', {
      inventoryOrderId: order.id,
      totalExpected,
      totalReceived,
      expectedDamaged,
      expectedSemiDamaged,
      receivedDamaged,
      receivedSemiDamaged,
      unexpectedDamage,
      hasShortage,
      hasOverage,
      hasDamage,
    })

    // Assign status.
    const issueCount = [hasShortage, hasOverage, hasDamage].filter(Boolean).length

    if (issueCount === 0) {
      return ReceivingStatus.FULL
    }

    if (issueCount >= 2) {
      return ReceivingStatus.MIXED
    }

    // Exactly one issue.
    if (hasShortage) return ReceivingStatus.SHORTAGE
    if (hasOverage) return ReceivingStatus.OVERAGE
    return ReceivingStatus.DAMAGED
  }
}
