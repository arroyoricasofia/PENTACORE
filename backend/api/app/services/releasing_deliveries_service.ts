import logger from '@adonisjs/core/services/logger'
import CustomerOrder from '#models/customer_order'
import InventoryOrder from '#models/inventory_order'
import Delivery from '#models/delivery'
import ReleaseForm from '#models/release_form'
import OrderStatusHistory from '#models/order_status_history'
import User from '#models/user'
import StocksService from '#services/stocks_service'
import { NotificationsService } from '#services/notifications_service'
import AuditService from '#services/audit_service'
import { FilesService } from '#services/files_service'
import db from '@adonisjs/lucid/services/db'
import { Exception } from '@adonisjs/core/exceptions'
import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import {
  DeliveryStatus,
  CustomerOrderReleaseStatus,
  CustomerOrderStatus,
  InventoryOrderStatus,
  InventoryOrderType,
  SupplyType,
  StockMovementTransaction,
  StockMovementReference,
} from '@pentacore/models'

@inject()
export class ReleasingDeliveriesService {
  constructor(
    protected stocks: StocksService,
    protected notifications: NotificationsService,
    protected audit: AuditService,
    protected filesService: FilesService
  ) {}

  async confirmDelivery(
    orderId: string,
    request: {
      note?: string | null
      receivedBy?: string | null
      deliveryNotes?: string | null
      releaseId?: string | null
      deliveryId?: number | null
      evidenceFileIds?: string[]
    },
    actor?: User,
    ctx?: HttpContext
  ): Promise<{ orderId: string; delivery: Delivery | null }> {
    logger.info('Confirming delivery for order %s', orderId, request)
    const order = await CustomerOrder.query()
      .where('id', orderId)
      .preload('items')
      .preload('releaseForms', (rq) =>
        rq.preload('deliveries', (dq) => dq.orderBy('created_at', 'desc'))
      )
      .first()

    if (!order) {
      const invOrder = await InventoryOrder.query()
        .where('id', orderId)
        .where('type', InventoryOrderType.TRANSFER)
        .first()

      if (invOrder) {
        throw new Exception(
          'Transfer order deliveries cannot be manually confirmed. Delivery is automatically confirmed upon receipt and confirmation by the destination warehouse in Receiving.',
          { status: 400 }
        )
      }

      throw new Exception('Order not found', { status: 404 })
    }

    if (request.releaseId) {
      const release = await ReleaseForm.find(request.releaseId)
      if (release?.inventoryOrderId) {
        throw new Exception(
          'Transfer order deliveries cannot be manually confirmed. Delivery is automatically confirmed upon receipt and confirmation by the destination warehouse in Receiving.',
          { status: 400 }
        )
      }
    }

    if (request.deliveryId) {
      const delivery = await Delivery.query()
        .where('id', request.deliveryId)
        .preload('releaseForm')
        .first()
      if (delivery?.releaseForm?.inventoryOrderId) {
        throw new Exception(
          'Transfer order deliveries cannot be manually confirmed. Delivery is automatically confirmed upon receipt and confirmation by the destination warehouse in Receiving.',
          { status: 400 }
        )
      }
    }

    const trx = await db.transaction()
    let targetDelivery: Delivery | null = null
    let targetRelease: ReleaseForm | undefined

    try {
      const noteParts: string[] = []
      if (request.receivedBy && request.receivedBy.trim()) {
        noteParts.push(`Received by: ${request.receivedBy.trim()}`)
      }
      const remarks = request.deliveryNotes || request.note
      if (remarks && remarks.trim()) {
        noteParts.push(remarks.trim())
      }
      const combinedNote = noteParts.join(' - ') || 'Delivery confirmed'

      targetRelease = request.releaseId
        ? order.releaseForms.find((rf) => rf.id === request.releaseId)
        : order.releaseForms[0]

      if (!targetRelease && order.releaseForms.length > 0) {
        targetRelease = order.releaseForms[0]
      }

      if (targetRelease) {
        if (request.deliveryId) {
          targetDelivery = targetRelease.deliveries.find((d) => d.id === request.deliveryId) ?? null
        }
        if (!targetDelivery) {
          targetDelivery =
            targetRelease.deliveries.find((d) => d.status === DeliveryStatus.IN_TRANSIT) ?? null
        }
        if (!targetDelivery) {
          targetDelivery = new Delivery()
          targetDelivery.releaseId = targetRelease.id
        }
        targetDelivery.status = DeliveryStatus.DELIVERED
        targetDelivery.note = combinedNote
        targetDelivery.useTransaction(trx)
        await targetDelivery.save()
      }

      // Check overall order fulfillment and deliveries status across all release forms
      const isFullyFulfilled =
        (order.items || []).length > 0 &&
        order.items.every((i) => (i.releasedQuantity ?? 0) >= (i.quantity ?? 0))
      const hasOtherInTransit = (order.releaseForms || []).some((rf) =>
        (rf.deliveries || []).some(
          (d) => d.id !== targetDelivery?.id && d.status === DeliveryStatus.IN_TRANSIT
        )
      )
      const allReleaseDeliveriesDelivered = (order.releaseForms || []).every((rf) =>
        (rf.deliveries || []).every((d) =>
          d.id === targetDelivery?.id ? true : d.status === DeliveryStatus.DELIVERED
        )
      )

      if (isFullyFulfilled && allReleaseDeliveriesDelivered) {
        // Entire order is fully released and all shipments delivered
        await OrderStatusHistory.create(
          {
            orderId: order.id,
            status: CustomerOrderStatus.DELIVERED,
            notes: combinedNote,
          },
          { client: trx }
        )

        if (order.userId) {
          this.notifications
            .create({
              userId: order.userId,
              title: 'Order Delivered',
              content: `Your order ${order.trackingId} has been successfully delivered! Please confirm receipt in your account.`,
              actionUrl: `/account/orders/${order.id}/details`,
              notificationType: 'ORDER_DELIVERED',
            })
            .catch((err) => logger.error({ err }, 'Failed to send order delivered notification'))
        }
      } else if (hasOtherInTransit) {
        logger.info(
          'Partial delivery confirmed for order %s; other shipments still in transit',
          order.id
        )
      } else {
        await OrderStatusHistory.create(
          {
            orderId: order.id,
            status: CustomerOrderStatus.FOR_DELIVERY,
            notes: `Delivery completed for shipment ${targetRelease?.releaseName || 'Release'}. Remaining items pending dispatch.`,
          },
          { client: trx }
        )

        if (order.userId) {
          const releaseTitle =
            targetRelease?.releaseName || `Release #${targetRelease?.releaseNumber || ''}`
          this.notifications
            .create({
              userId: order.userId,
              title: 'Partial Delivery Completed',
              content: `Items from ${releaseTitle} for your order ${order.trackingId} have been delivered! Our team is preparing the remainder of your order.`,
              actionUrl: `/account/orders/${order.id}/details`,
              notificationType: 'ORDER_DELIVERED',
            })
            .catch((err) => logger.error({ err }, 'Failed to send partial delivery notification'))
        }
      }

      if (actor) {
        await this.audit.log(actor, {
          event: 'customer_order.delivery_confirmed',
          auditableType: 'CustomerOrder',
          auditableId: order.id,
          newValues: {
            deliveryId: targetDelivery?.id,
            releaseId: targetRelease?.id,
            status: DeliveryStatus.DELIVERED,
            note: combinedNote,
          },
          ctx,
        })
      }

      await trx.commit()

      // Associate uploaded evidence files with Delivery record and ReleaseForm
      if (request.evidenceFileIds && request.evidenceFileIds.length > 0) {
        const uploaderId = actor?.id || 'system'
        if (targetDelivery) {
          await this.filesService.associateFiles(
            request.evidenceFileIds,
            String(targetDelivery.id),
            uploaderId
          )
        }
        if (targetRelease) {
          await this.filesService.associateFiles(
            request.evidenceFileIds,
            targetRelease.id,
            uploaderId
          )
        }
      }

      return { orderId: order.id, delivery: targetDelivery }
    } catch (err) {
      await trx.rollback()
      throw err
    }
  }

  async cancelDeliveryTransit(
    deliveryId: number,
    request: { reason: string; note?: string | null },
    actor?: User,
    ctx?: HttpContext
  ): Promise<{ orderId: string; delivery: Delivery }> {
    logger.info('Cancelling transit for delivery %d', deliveryId, request)
    const delivery = await Delivery.query()
      .where('id', deliveryId)
      .preload('releaseForm', (rq) =>
        rq
          .preload('customerOrder', (oq) =>
            oq.preload('items').preload('releaseForms', (rfq) => rfq.preload('deliveries'))
          )
          .preload('inventoryOrder', (ioq) =>
            ioq.preload('items').preload('releaseForms', (rfq) => rfq.preload('deliveries'))
          )
      )
      .firstOrFail()

    const combinedReason = `${request.reason}${request.note?.trim() ? ' - ' + request.note.trim() : ''}`

    delivery.status = DeliveryStatus.FOR_REDELIVERY
    delivery.note = combinedReason
    await delivery.save()

    const order = delivery.releaseForm.customerOrder
    if (order) {
      const otherInTransit = order.releaseForms?.some((rf) =>
        rf.deliveries?.some((d) => d.id !== delivery.id && d.status === DeliveryStatus.IN_TRANSIT)
      )

      if (!otherInTransit) {
        await OrderStatusHistory.create({
          orderId: order.id,
          status: CustomerOrderStatus.FOR_DELIVERY,
          notes: combinedReason,
        })
      }

      if (order.userId) {
        const releaseTitle =
          delivery.releaseForm.releaseName || `Release #${delivery.releaseForm.releaseNumber}`
        this.notifications
          .create({
            userId: order.userId,
            title: 'Delivery Rescheduled',
            content: `Delivery for ${releaseTitle} (${order.trackingId}) was rescheduled: ${combinedReason}. Our team will re-dispatch your package soon.`,
            actionUrl: `/account/orders/${order.id}/details`,
            notificationType: 'ORDER_FOR_DELIVERY',
          })
          .catch((err) => logger.error({ err }, 'Failed to send delivery rescheduled notification'))
      }
    }

    if (actor) {
      await this.audit.log(actor, {
        event: 'delivery.transit_cancelled',
        auditableType: 'Delivery',
        auditableId: String(delivery.id),
        newValues: { status: DeliveryStatus.FOR_REDELIVERY, note: combinedReason },
        ctx,
      })
    }

    return {
      orderId: order?.id || delivery.releaseForm.inventoryOrderId || delivery.releaseForm.orderId!,
      delivery,
    }
  }

  async redispatchDelivery(
    deliveryId: number,
    request?: { courier?: string | null; note?: string | null },
    actor?: User,
    ctx?: HttpContext
  ): Promise<{ orderId: string; delivery: Delivery }> {
    logger.info('Re-dispatching delivery %d', deliveryId, request)
    const delivery = await Delivery.query()
      .where('id', deliveryId)
      .preload('releaseForm', (rq) => rq.preload('customerOrder').preload('inventoryOrder'))
      .firstOrFail()

    delivery.status = DeliveryStatus.IN_TRANSIT
    if (request?.courier !== undefined) {
      delivery.courier = request.courier?.trim() || null
    }

    if (request?.note?.trim()) {
      delivery.note = request.note.trim()
    } else {
      delivery.note = delivery.releaseForm.inventoryOrderId
        ? 'Transfer shipment re-dispatched to destination warehouse'
        : 'Re-dispatched for delivery'
    }
    await delivery.save()

    const order = delivery.releaseForm.customerOrder
    if (order) {
      await OrderStatusHistory.create({
        orderId: order.id,
        status: CustomerOrderStatus.IN_TRANSIT,
        notes: request?.note?.trim() || 'Shipment re-dispatched for delivery',
      })

      if (order.userId) {
        const releaseTitle =
          delivery.releaseForm.releaseName || `Release #${delivery.releaseForm.releaseNumber}`
        this.notifications
          .create({
            userId: order.userId,
            title: 'Order Out for Delivery',
            content: `Shipment ${releaseTitle} for your order ${order.trackingId} is out for delivery! Please prepare to receive it today.`,
            actionUrl: `/account/orders/${order.id}/details`,
            notificationType: 'ORDER_IN_TRANSIT',
          })
          .catch((err) => logger.error({ err }, 'Failed to send in-transit notification'))
      }
    }

    if (actor) {
      await this.audit.log(actor, {
        event: 'delivery.redispatched',
        auditableType: 'Delivery',
        auditableId: String(delivery.id),
        newValues: {
          status: DeliveryStatus.IN_TRANSIT,
          note: delivery.note,
          courier: delivery.courier,
          plate: delivery.plate,
        },
        ctx,
      })
    }

    return {
      orderId: order?.id || delivery.releaseForm.inventoryOrderId || delivery.releaseForm.orderId!,
      delivery,
    }
  }

  async updateWhereabouts(
    deliveryId: number,
    request: { note: string; status?: DeliveryStatus },
    actor?: User,
    ctx?: HttpContext
  ): Promise<Delivery> {
    logger.info('Updating whereabouts for delivery %d', deliveryId, request)
    const delivery = await Delivery.query()
      .where('id', deliveryId)
      .preload('releaseForm', (rq) => rq.preload('customerOrder').preload('inventoryOrder'))
      .firstOrFail()

    delivery.note = request.note
    if (request.status) {
      delivery.status = request.status
    }
    await delivery.save()

    if (actor) {
      await this.audit.log(actor, {
        event: 'delivery.whereabouts_updated',
        auditableType: 'Delivery',
        auditableId: String(delivery.id),
        newValues: { status: delivery.status, note: delivery.note },
        ctx,
      })
    }

    return delivery
  }

  async returnDeliveryToWarehouse(
    deliveryId: number,
    actor?: User,
    ctx?: HttpContext
  ): Promise<{ orderId: string; delivery: Delivery }> {
    logger.info('Returning delivery %d items to warehouse stock', deliveryId)
    const delivery = await Delivery.query()
      .where('id', deliveryId)
      .preload('releaseForm', (rq) =>
        rq
          .preload('items', (iq) => iq.preload('orderItem').preload('inventoryOrderItem'))
          .preload('customerOrder', (oq) =>
            oq.preload('items').preload('releaseForms', (rfq) => rfq.preload('deliveries'))
          )
          .preload('inventoryOrder', (ioq) =>
            ioq
              .preload('items')
              .preload('transferOrder')
              .preload('releaseForms', (rfq) => rfq.preload('deliveries'))
          )
      )
      .firstOrFail()

    const releaseForm = delivery.releaseForm
    if (!releaseForm) {
      throw new Exception('Associated release form not found for delivery')
    }

    if (releaseForm.status === CustomerOrderReleaseStatus.CANCELLED) {
      throw new Exception('Release form has already been cancelled and returned to warehouse')
    }

    if (delivery.status === DeliveryStatus.DELIVERED) {
      throw new Exception('Cannot return a successfully delivered shipment to warehouse')
    }

    const order = releaseForm.customerOrder
    const invOrder = releaseForm.inventoryOrder

    if (!order && !invOrder) {
      throw new Exception('Associated order not found for release form')
    }

    const originalReason = delivery.note?.trim()
    const returnedBy = actor ? `${actor.firstName} ${actor.lastName}` : null
    const returnSuffix = returnedBy
      ? `Returned to warehouse by ${returnedBy}`
      : 'Returned to warehouse'
    const returnNote = originalReason ? `${originalReason} — ${returnSuffix}` : returnSuffix

    const trx = await db.transaction()

    try {
      if (invOrder) {
        const fromWarehouseId = releaseForm.warehouseId || invOrder.transferOrder?.fromWarehouseId
        if (!fromWarehouseId) {
          throw new Exception('Origin warehouse not found for transfer order')
        }

        const transferRef = invOrder.name || `TO-${invOrder.id}`

        // 1. Restock physical items into origin warehouse inventory & re-reserve them
        for (const item of releaseForm.items) {
          const orderItem = item.inventoryOrderItem
          if (orderItem && item.quantity > 0) {
            // Restore physical stock in origin warehouse
            await this.stocks.updateStock(
              fromWarehouseId,
              orderItem.variationId,
              item.quantity,
              (orderItem.supply as SupplyType) ?? SupplyType.GOOD,
              StockMovementTransaction.TRANSFER,
              StockMovementReference.TransferOrder,
              transferRef,
              trx
            )

            // Re-reserve stock so other orders do not claim it before this transfer order is released again
            await this.stocks.reserveStock(
              fromWarehouseId,
              orderItem.variationId,
              item.quantity,
              trx,
              (orderItem.supply as SupplyType) ?? SupplyType.GOOD,
              true
            )
          }
        }

        // 2. Mark release form as cancelled
        releaseForm.status = CustomerOrderReleaseStatus.CANCELLED
        releaseForm.useTransaction(trx)
        await releaseForm.save()

        // 3. Mark delivery as cancelled with return notes
        delivery.status = DeliveryStatus.CANCELLED
        delivery.note = returnNote
        delivery.useTransaction(trx)
        await delivery.save()

        // 4. Synchronize inventory order status:
        // If there are no other active (non-cancelled) release forms, revert to PENDING
        const otherActiveReleases = (invOrder.releaseForms || []).some(
          (rf) => rf.id !== releaseForm.id && rf.status !== CustomerOrderReleaseStatus.CANCELLED
        )

        if (!otherActiveReleases) {
          invOrder.status = InventoryOrderStatus.PENDING
          invOrder.useTransaction(trx)
          await invOrder.save()
        }

        await trx.commit()

        if (actor) {
          await this.audit.log(actor, {
            event: 'delivery.returned_to_warehouse',
            auditableType: 'ReleaseForm',
            auditableId: releaseForm.id,
            newValues: {
              releaseStatus: CustomerOrderReleaseStatus.CANCELLED,
              deliveryStatus: DeliveryStatus.CANCELLED,
              note: returnNote,
              returnedBy: returnedBy || 'system',
            },
            ctx,
          })
        }

        return { orderId: invOrder.id, delivery }
      }

      // Customer Order Restock Flow
      const salesOrderRefId =
        order!.trackingIdNumber !== null
          ? `ORD-${String(order!.trackingIdNumber).padStart(6, '0')}`
          : order!.id

      // 1. Restock physical items into warehouse inventory & re-reserve them for this customer order
      for (const item of releaseForm.items) {
        const orderItem = item.orderItem
        if (orderItem && item.quantity > 0) {
          // Decrement the released quantity on the order item
          orderItem.releasedQuantity = Math.max(0, orderItem.releasedQuantity - item.quantity)
          orderItem.useTransaction(trx)
          await orderItem.save()

          if (orderItem.variationId && releaseForm.warehouseId) {
            // Restore physical stock in warehouse
            await this.stocks.updateStock(
              releaseForm.warehouseId,
              orderItem.variationId,
              item.quantity,
              (orderItem.supply as SupplyType) ?? SupplyType.GOOD,
              StockMovementTransaction.RETURN,
              StockMovementReference.SalesOrder,
              salesOrderRefId,
              trx
            )

            // Re-reserve stock so other orders do not claim it before this order is released again
            await this.stocks.reserveStock(
              releaseForm.warehouseId,
              orderItem.variationId,
              item.quantity,
              trx,
              (orderItem.supply as SupplyType) ?? SupplyType.GOOD,
              true
            )
          }

          // Delete release allocations linked to this release item
          await trx.rawQuery('DELETE FROM release_allocations WHERE release_item_id = ?', [item.id])
        }
      }

      // 2. Mark release form as cancelled
      releaseForm.status = CustomerOrderReleaseStatus.CANCELLED
      releaseForm.useTransaction(trx)
      await releaseForm.save()

      // 3. Mark delivery as cancelled with return notes
      delivery.status = DeliveryStatus.CANCELLED
      delivery.note = returnNote
      delivery.useTransaction(trx)
      await delivery.save()

      // 4. Synchronize order status
      const otherInTransit = order.releaseForms?.some(
        (rf) =>
          rf.id !== releaseForm.id &&
          rf.status !== CustomerOrderReleaseStatus.CANCELLED &&
          rf.deliveries?.some((d) => d.id !== delivery.id && d.status === DeliveryStatus.IN_TRANSIT)
      )

      if (!otherInTransit) {
        const newStatus = new OrderStatusHistory()
        newStatus.orderId = order.id
        newStatus.status = CustomerOrderStatus.FOR_DELIVERY
        newStatus.notes = `Release ${releaseForm.releaseName || 'REL-' + releaseForm.releaseNumber}: ${returnNote}`
        newStatus.useTransaction(trx)
        await newStatus.save()
      }

      await trx.commit()

      // 5. Notify customer if userId exists
      if (order.userId) {
        const releaseTitle = releaseForm.releaseName || `Release #${releaseForm.releaseNumber}`
        this.notifications
          .create({
            userId: order.userId,
            title: 'Delivery Returned to Warehouse',
            content: `Items from shipment ${releaseTitle} for order ${order.trackingId} have been returned to the warehouse${originalReason ? ' (' + originalReason + ')' : ''}. A new release will be prepared.`,
            actionUrl: `/account/orders/${order.id}/details`,
            notificationType: 'ORDER_FOR_DELIVERY',
          })
          .catch((err) =>
            logger.error({ err }, 'Failed to send delivery returned to warehouse notification')
          )
      }

      // 6. Audit log
      if (actor) {
        await this.audit.log(actor, {
          event: 'delivery.returned_to_warehouse',
          auditableType: 'ReleaseForm',
          auditableId: releaseForm.id,
          newValues: {
            releaseStatus: CustomerOrderReleaseStatus.CANCELLED,
            deliveryStatus: DeliveryStatus.CANCELLED,
            note: returnNote,
            returnedBy: returnedBy || 'system',
          },
          ctx,
        })
      }

      return { orderId: order!.id, delivery }
    } catch (err) {
      await trx.rollback()
      throw err
    }
  }
}
