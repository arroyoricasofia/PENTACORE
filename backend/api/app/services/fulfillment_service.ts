import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import logger from '@adonisjs/core/services/logger'
import { TransactionClientContract } from '@adonisjs/lucid/types/database'
import CustomerOrder from '#models/customer_order'
import CustomerOrderItem from '#models/customer_order_item'
import WarehouseStock from '#models/warehouse_stock'
import OrderStatusHistory from '#models/order_status_history'
import User from '#models/user'
import Warehouse from '#models/warehouse'
import { NotificationsService } from '#services/notifications_service'
import { EmailQueueService } from '#services/email_queue_service'
import { CustomerOrderStatus, DeliveryMethod } from '@pentacore/models'
import env from '#start/env'

@inject()
export default class FulfillmentService {
  constructor(
    protected notifications: NotificationsService,
    protected emailQueue: EmailQueueService
  ) {}

  async processAllocations(
    warehouseId: string,
    variationId: number,
    transaction?: TransactionClientContract
  ) {
    const ownsTransaction = !transaction
    const trx = transaction ?? (await db.transaction())

    try {
      const stock = await WarehouseStock.query({ client: trx })
        .where('warehouse_id', warehouseId)
        .where('variation_id', variationId)
        .forUpdate()
        .first()

      if (!stock) {
        logger.info('FulfillmentService: No stock record found, skipping', {
          warehouseId,
          variationId,
        })
        if (ownsTransaction) await trx.commit()
        return
      }

      const totalClaimedResult = await CustomerOrderItem.query({ client: trx })
        .innerJoin('customer_orders', 'customer_orders.id', 'customer_order_items.order_id')
        .where('customer_orders.warehouse_id', warehouseId)
        .where('customer_order_items.variation_id', variationId)
        .whereIn('customer_order_items.order_id', (subquery) => {
          subquery
            .select('osh1.order_id')
            .from('order_status_histories as osh1')
            .whereIn('osh1.status', [
              CustomerOrderStatus.AWAITING_STOCK,
              CustomerOrderStatus.PARTIALLY_READY_FOR_PICKUP,
              CustomerOrderStatus.PARTIALLY_READY_FOR_DELIVERY,
              CustomerOrderStatus.FOR_PICKUP,
              CustomerOrderStatus.FOR_DELIVERY,
            ])
            .whereRaw(
              'osh1.created_at = (SELECT MAX(created_at) FROM order_status_histories as osh2 WHERE osh2.order_id = osh1.order_id)'
            )
        })
        .sum('customer_order_items.allocated_quantity as total_allocated')
        .sum('customer_order_items.released_quantity as total_released')
        .first()

      const totalAllocated = Number(totalClaimedResult?.$extras.total_allocated ?? 0)
      const totalReleased = Number(totalClaimedResult?.$extras.total_released ?? 0)
      const currentlyHeld = totalAllocated - totalReleased // units on shelf claimed by orders
      let availableToAllocate = stock.good - currentlyHeld

      logger.info('FulfillmentService: Allocation sweep starting', {
        warehouseId,
        variationId,
        goodStock: stock.good,
        totalAllocated,
        totalReleased,
        currentlyHeld,
        availableToAllocate,
      })

      // ── Deallocation pass ──────────────────────────────────────────────────
      // If good stock has shrunk below what active orders are currently holding,
      // walk through allocated (but not yet released) orders in reverse-creation
      // order (LIFO) and reduce their allocatedQuantity to match actual stock.
      if (availableToAllocate < 0) {
        logger.info('FulfillmentService: Over-committed — running deallocation pass', {
          warehouseId,
          variationId,
          overCommitment: Math.abs(availableToAllocate),
        })

        // Fetch orders that still have unreleased allocated stock (all active fulfillment statuses)
        const allocatedOrders = await CustomerOrder.query({ client: trx })
          .where('warehouse_id', warehouseId)
          .whereIn('id', (subquery) => {
            subquery
              .select('osh1.order_id')
              .from('order_status_histories as osh1')
              .whereIn('osh1.status', [
                CustomerOrderStatus.FOR_PICKUP,
                CustomerOrderStatus.FOR_DELIVERY,
                CustomerOrderStatus.PARTIALLY_READY_FOR_PICKUP,
                CustomerOrderStatus.PARTIALLY_READY_FOR_DELIVERY,
                CustomerOrderStatus.AWAITING_STOCK,
              ])
              .whereRaw(
                'osh1.created_at = (SELECT MAX(created_at) FROM order_status_histories as osh2 WHERE osh2.order_id = osh1.order_id)'
              )
          })
          .preload('items', (q) => {
            q.where('variation_id', variationId)
          })
          .preload('statusHistory', (q) => q.orderBy('created_at', 'desc'))
          .orderBy('created_at', 'desc') // LIFO: most recent order gets deallocated first

        let overCommitment = Math.abs(availableToAllocate)

        for (const order of allocatedOrders) {
          if (overCommitment <= 0) break

          for (const item of order.items) {
            if (overCommitment <= 0) break

            // Cannot deallocate below what has already been physically released
            const unreleasedAllocation = item.allocatedQuantity - item.releasedQuantity
            if (unreleasedAllocation <= 0) continue

            const toRemove = Math.min(unreleasedAllocation, overCommitment)
            item.allocatedQuantity -= toRemove
            item.useTransaction(trx)
            await item.save()
            overCommitment -= toRemove

            logger.info(
              'FulfillmentService: Deallocated units from order item due to stock shrinkage',
              {
                orderId: order.id,
                itemId: item.id,
                variationId,
                removedQty: toRemove,
                newAllocatedQty: item.allocatedQuantity,
                remainingOverCommitment: overCommitment,
              }
            )
          }

          // Re-evaluate and potentially demote this order's status
          await this.updateOrderStatus(order, trx)
        }

        // Recalculate availableToAllocate after the deallocation pass
        availableToAllocate = 0 // Nothing left to forward-allocate when we were over-committed
      }

      // ── Forward-allocation pass ────────────────────────────────────────────
      if (availableToAllocate <= 0) {
        logger.info('FulfillmentService: No available stock to allocate after deallocation pass', {
          warehouseId,
          variationId,
        })
        if (ownsTransaction) await trx.commit()
        return
      }

      const waitingOrders = await CustomerOrder.query({ client: trx })
        .where('warehouse_id', warehouseId)
        .whereIn('id', (subquery) => {
          subquery
            .select('osh1.order_id')
            .from('order_status_histories as osh1')
            .whereIn('osh1.status', [
              CustomerOrderStatus.AWAITING_STOCK,
              CustomerOrderStatus.PARTIALLY_READY_FOR_PICKUP,
              CustomerOrderStatus.PARTIALLY_READY_FOR_DELIVERY,
            ])
            .whereRaw(
              'osh1.created_at = (SELECT MAX(created_at) FROM order_status_histories as osh2 WHERE osh2.order_id = osh1.order_id)'
            )
        })
        .preload('items', (q) => {
          q.where('variation_id', variationId)
        })
        .preload('statusHistory', (q) => q.orderBy('created_at', 'desc'))
        .orderBy('created_at', 'asc')

      logger.info('FulfillmentService: Found %d waiting orders', waitingOrders.length)

      for (const order of waitingOrders) {
        if (availableToAllocate <= 0) break

        for (const item of order.items) {
          if (availableToAllocate <= 0) break

          const deficit = item.quantity - item.allocatedQuantity
          if (deficit <= 0) continue

          const toAllocate = Math.min(deficit, availableToAllocate)
          item.allocatedQuantity += toAllocate
          item.useTransaction(trx)
          await item.save()
          availableToAllocate -= toAllocate

          logger.info('FulfillmentService: Allocated %d units to order item', toAllocate, {
            orderId: order.id,
            itemId: item.id,
            variationId,
            newAllocatedQty: item.allocatedQuantity,
            remaining: availableToAllocate,
          })
        }

        await this.updateOrderStatus(order, trx)
      }

      const unfulfilledDemand = await CustomerOrderItem.query({ client: trx })
        .innerJoin('customer_orders', 'customer_orders.id', 'customer_order_items.order_id')
        .where('customer_orders.warehouse_id', warehouseId)
        .where('customer_order_items.variation_id', variationId)
        .whereIn('customer_order_items.order_id', (subquery) => {
          subquery
            .select('osh1.order_id')
            .from('order_status_histories as osh1')
            .whereIn('osh1.status', [
              CustomerOrderStatus.AWAITING_STOCK,
              CustomerOrderStatus.PARTIALLY_READY_FOR_PICKUP,
              CustomerOrderStatus.PARTIALLY_READY_FOR_DELIVERY,
            ])
            .whereRaw(
              'osh1.created_at = (SELECT MAX(created_at) FROM order_status_histories as osh2 WHERE osh2.order_id = osh1.order_id)'
            )
        })
        .sum('customer_order_items.quantity as total_demand')
        .first()

      // Already-held stock: orders that are ready but not yet released — count allocated - released
      const heldStock = await CustomerOrderItem.query({ client: trx })
        .innerJoin('customer_orders', 'customer_orders.id', 'customer_order_items.order_id')
        .where('customer_orders.warehouse_id', warehouseId)
        .where('customer_order_items.variation_id', variationId)
        .whereIn('customer_order_items.order_id', (subquery) => {
          subquery
            .select('osh1.order_id')
            .from('order_status_histories as osh1')
            .whereIn('osh1.status', [
              CustomerOrderStatus.FOR_PICKUP,
              CustomerOrderStatus.FOR_DELIVERY,
            ])
            .whereRaw(
              'osh1.created_at = (SELECT MAX(created_at) FROM order_status_histories as osh2 WHERE osh2.order_id = osh1.order_id)'
            )
        })
        .sum('customer_order_items.allocated_quantity as total_allocated')
        .sum('customer_order_items.released_quantity as total_released')
        .first()

      const totalUnfulfilledDemand = Number(unfulfilledDemand?.$extras.total_demand ?? 0)
      const totalHeld = Math.max(
        0,
        Number(heldStock?.$extras.total_allocated ?? 0) -
          Number(heldStock?.$extras.total_released ?? 0)
      )
      const newReserved = totalUnfulfilledDemand + totalHeld

      stock.useTransaction(trx)
      stock.reserved = newReserved
      await stock.save()

      if (ownsTransaction) await trx.commit()

      logger.info('FulfillmentService: Allocation sweep completed', {
        warehouseId,
        variationId,
        reserved: stock.reserved,
        remainingAvailable: availableToAllocate,
      })
    } catch (error) {
      logger.error('FulfillmentService: Allocation sweep failed', {
        warehouseId,
        variationId,
        error,
      })
      if (ownsTransaction) await trx.rollback()
      throw error
    }
  }

  async updateOrderStatus(order: CustomerOrder, trx: TransactionClientContract) {
    const allItems = await CustomerOrderItem.query({ client: trx }).where('order_id', order.id)

    const totalOrdered = allItems.reduce((sum, item) => sum + item.quantity, 0)
    const totalAllocated = allItems.reduce((sum, item) => sum + item.allocatedQuantity, 0)

    const isPickup = order.shippingMethod === DeliveryMethod.PICKUP

    let newStatus: CustomerOrderStatus
    if (totalAllocated === 0) {
      newStatus = CustomerOrderStatus.AWAITING_STOCK
    } else if (totalAllocated < totalOrdered) {
      newStatus = isPickup
        ? CustomerOrderStatus.PARTIALLY_READY_FOR_PICKUP
        : CustomerOrderStatus.PARTIALLY_READY_FOR_DELIVERY
    } else {
      newStatus = isPickup ? CustomerOrderStatus.FOR_PICKUP : CustomerOrderStatus.FOR_DELIVERY
    }

    const currentStatus = order.status
    if (currentStatus === newStatus) {
      return
    }

    await OrderStatusHistory.create({ orderId: order.id, status: newStatus }, { client: trx })

    logger.info('FulfillmentService: Order status updated', {
      orderId: order.id,
      fromStatus: currentStatus,
      toStatus: newStatus,
      totalOrdered,
      totalAllocated,
    })

    if (order.userId) {
      const trackingId = order.trackingId
      const isBackorderResolved =
        (currentStatus === CustomerOrderStatus.PARTIALLY_READY_FOR_PICKUP ||
          currentStatus === CustomerOrderStatus.PARTIALLY_READY_FOR_DELIVERY) &&
        (newStatus === CustomerOrderStatus.FOR_PICKUP ||
          newStatus === CustomerOrderStatus.FOR_DELIVERY)

      if (isBackorderResolved) {
        this.notifications
          .create({
            userId: order.userId,
            title: 'Backorder Complete',
            content: `The pending stocks for your order ${trackingId} have successfully arrived! Your order is now fully ready for release.`,
            actionUrl: `/account/orders/${order.id}/details`,
            notificationType: 'BACKORDER_FULFILLED',
          })
          .catch((err) => logger.error({ err }, 'Failed to send backorder notification'))

        if (isPickup) {
          this.sendPickupEmail(order, trackingId).catch((err) =>
            logger.error({ err }, 'Failed to queue pickup email for backorder fulfillment')
          )
        }
      } else if (newStatus === CustomerOrderStatus.FOR_PICKUP) {
        this.notifications
          .create({
            userId: order.userId,
            title: 'Order Ready for Pickup',
            content: `Your order ${trackingId} is fully allocated and ready for pickup at our warehouse.`,
            actionUrl: `/account/orders/${order.id}/details`,
            notificationType: 'ORDER_READY_PICKUP',
          })
          .catch((err) => logger.error({ err }, 'Failed to send ready-for-pickup notification'))

        this.sendPickupEmail(order, trackingId).catch((err) =>
          logger.error({ err }, 'Failed to queue ready-for-pickup email')
        )
      } else if (newStatus === CustomerOrderStatus.FOR_DELIVERY) {
        this.notifications
          .create({
            userId: order.userId,
            title: 'Order Packed',
            content: `Your order ${trackingId} has been packed and is scheduled for future dispatch.`,
            actionUrl: `/account/orders/${order.id}/details`,
            notificationType: 'ORDER_PACKED',
          })
          .catch((err) => logger.error({ err }, 'Failed to send order-packed notification'))
      }
    }
  }

  private async sendPickupEmail(order: CustomerOrder, trackingId: string) {
    if (!order.userId) return
    const user = await User.find(order.userId)
    if (!user || !user.email) return

    const warehouse = order.warehouseId ? await Warehouse.find(order.warehouseId) : null

    const storeUrl = env.get('STORE_URL', 'http://localhost:4200')
    const actionUrl = `${storeUrl}/account/orders/${order.id}/details`

    await this.emailQueue.enqueue({
      type: 'order_ready_for_pickup',
      recipient: user.email,
      payload: {
        firstName: user.firstName || 'Customer',
        trackingId,
        warehouseName: warehouse?.name,
        actionUrl,
      },
    })
  }

  async deallocateOrder(order: CustomerOrder, trx: TransactionClientContract) {
    const items = await CustomerOrderItem.query({ client: trx }).where('order_id', order.id)

    const variationIds = new Set<number>()

    for (const item of items) {
      if (item.allocatedQuantity > 0) {
        logger.info(
          'FulfillmentService: Deallocating %d units from item %d',
          item.allocatedQuantity,
          item.id
        )
        item.allocatedQuantity = 0
        item.useTransaction(trx)
        await item.save()
      }
      if (item.variationId) {
        variationIds.add(item.variationId)
      }
    }

    if (order.warehouseId) {
      for (const variationId of variationIds) {
        await this.processAllocations(order.warehouseId, variationId, trx)
      }
    }
  }
}
