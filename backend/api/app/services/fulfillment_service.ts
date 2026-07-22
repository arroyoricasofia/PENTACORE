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
  /**
   * Called after:
   *  1. Payment approval (to immediately allocate on-hand stock)
   *  2. Inventory order confirmation (to distribute newly received stock)
   *  3. Order cancellation (to re-allocate freed stock)
   */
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

      if (availableToAllocate <= 0) {
        logger.info('FulfillmentService: No available stock to allocate', {
          warehouseId,
          variationId,
        })
        if (ownsTransaction) await trx.commit()
        return
      }

      // sorted by FIFO (oldest first)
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

      // Allocate stock to orders in FIFO order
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

        // Update the order's status based on its overall allocation state
        await this.updateOrderStatus(order, trx)
      }

      if (ownsTransaction) await trx.commit()

      logger.info('FulfillmentService: Allocation sweep completed', {
        warehouseId,
        variationId,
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
    // Reload all items for this order to get the full allocation picture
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

    // Only create a new status history entry if the status actually changed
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

    // Send customer notifications based on the status transition
    if (order.userId) {
      const trackingId = order.trackingId
      const isBackorderResolved =
        (currentStatus === CustomerOrderStatus.PARTIALLY_READY_FOR_PICKUP ||
          currentStatus === CustomerOrderStatus.PARTIALLY_READY_FOR_DELIVERY) &&
        (newStatus === CustomerOrderStatus.FOR_PICKUP ||
          newStatus === CustomerOrderStatus.FOR_DELIVERY)

      if (isBackorderResolved) {
        // Backorder fulfilled — stocks arrived to complete the order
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

  /**
   * Deallocate stock for all items in a cancelled order, then re-run allocation
   * for the affected variations so the next order in line can receive the freed stock.
   */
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

    // Re-run allocation for each affected variation so next-in-line orders get the stock
    if (order.warehouseId) {
      for (const variationId of variationIds) {
        await this.processAllocations(order.warehouseId, variationId, trx)
      }
    }
  }
}
