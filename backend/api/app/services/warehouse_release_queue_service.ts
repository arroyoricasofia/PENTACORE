import logger from '@adonisjs/core/services/logger'
import CustomerOrder from '#models/customer_order'
import WarehouseReleaseQueue from '#models/warehouse_release_queue'
import User from '#models/user'
import {
  CustomerOrderStatus,
  WarehouseReleaseQueueStatus,
  type WarehouseReleaseQueueDto,
} from '@pentacore/models'
import { Exception } from '@adonisjs/core/exceptions'
import { DateTime } from 'luxon'
import transmit from '@adonisjs/transmit/services/main'
import AuditService from '#services/audit_service'
import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'

@inject()
export class WarehouseReleaseQueueService {
  constructor(protected audit: AuditService) {}

  async addToQueue(orderNumber: number, warehouseId: string, actor?: User, ctx?: HttpContext) {
    logger.info('adding order %d to %s queue', orderNumber, warehouseId)

    const order = await CustomerOrder.query()
      .where('trackingIdNumber', orderNumber)
      .preload('items')
      .preload('statusHistory', (query) => query.orderBy('created_at', 'desc'))
      .firstOrFail()

    if (!order.isPaymentApproved) {
      throw new Exception('Cannot queue order before payment approval')
    }

    const isFullyReleased =
      order.items &&
      order.items.length > 0 &&
      order.items.every((i) => i.releasedQuantity >= i.quantity)

    if (isFullyReleased) {
      throw new Exception(
        'Order items are already fully released from warehouse. Direct dispatch can be performed without re-queuing.'
      )
    }

    if (
      order.status !== CustomerOrderStatus.FOR_PICKUP &&
      order.status !== CustomerOrderStatus.FOR_DELIVERY &&
      order.status !== CustomerOrderStatus.PARTIALLY_READY_FOR_PICKUP &&
      order.status !== CustomerOrderStatus.PARTIALLY_READY_FOR_DELIVERY
    ) {
      throw new Exception('Only FOR_PICKUP, FOR_DELIVERY, or PARTIALLY_READY orders can be queued')
    }

    if (order.warehouseId !== null && order.warehouseId !== warehouseId) {
      logger.warn('Order number %d does not belong to warehouse %s', orderNumber, warehouseId)
      throw new Exception(`Order number ${orderNumber} does not belong to warehouse ${warehouseId}`)
    }

    const activeQueue = await WarehouseReleaseQueue.query()
      .where('customer_order_tracking_id', orderNumber)
      .whereIn('status', [
        WarehouseReleaseQueueStatus.WAITING,
        WarehouseReleaseQueueStatus.PROCESSING,
      ])
      .first()

    if (activeQueue) {
      throw new Exception(`Order is already in the queue line.`)
    }

    const newQueue = await WarehouseReleaseQueue.create({
      warehouseId: warehouseId,
      customerOrderTrackingId: orderNumber,
      status: WarehouseReleaseQueueStatus.WAITING,
    })

    if (actor) {
      await this.audit.log(actor, {
        event: 'release_queue.added',
        auditableType: 'WarehouseReleaseQueue',
        auditableId: newQueue.id.toString(),
        newValues: newQueue.toJSON(),
        ctx,
      })
    }

    await this.broadcastQueueUpdate(warehouseId)
  }

  async beginProcessing(queueId: number, actor?: User, ctx?: HttpContext) {
    logger.info('beginning processing for queue %d', queueId)

    const queue = await WarehouseReleaseQueue.findOrFail(queueId)
    const oldValues = queue.toJSON()

    queue.status = WarehouseReleaseQueueStatus.PROCESSING
    queue.startedAt = DateTime.now()
    await queue.save()
    logger.info('successfully started processing for queue %d', queueId)

    if (actor) {
      await this.audit.log(actor, {
        event: 'release_queue.processing_started',
        auditableType: 'WarehouseReleaseQueue',
        auditableId: queue.id.toString(),
        oldValues,
        newValues: queue.toJSON(),
        ctx,
      })
    }

    await this.broadcastQueueUpdate(queue.warehouseId)
  }

  async cancelProcessing(queueId: number, actor?: User, ctx?: HttpContext) {
    logger.info('cancelling queue for %d', queueId)

    const queue = await WarehouseReleaseQueue.findOrFail(queueId)
    const oldValues = queue.toJSON()

    queue.status = WarehouseReleaseQueueStatus.WAITING
    await queue.save()
    logger.info('successfully cancelled processing for %d', queueId)

    if (actor) {
      await this.audit.log(actor, {
        event: 'release_queue.processing_cancelled',
        auditableType: 'WarehouseReleaseQueue',
        auditableId: queue.id.toString(),
        oldValues,
        newValues: queue.toJSON(),
        ctx,
      })
    }

    await this.broadcastQueueUpdate(queue.warehouseId)
  }

  async cancelQueue(queueId: number, actor?: User, ctx?: HttpContext) {
    logger.info('cancelling queue for %d', queueId)

    const queue = await WarehouseReleaseQueue.findOrFail(queueId)
    const oldValues = queue.toJSON()

    queue.status = WarehouseReleaseQueueStatus.SKIPPED
    await queue.save()
    logger.info('successfully cancelled queue for %d', queueId)

    if (actor) {
      await this.audit.log(actor, {
        event: 'release_queue.cancelled',
        auditableType: 'WarehouseReleaseQueue',
        auditableId: queue.id.toString(),
        oldValues,
        newValues: queue.toJSON(),
        ctx,
      })
    }

    await this.broadcastQueueUpdate(queue.warehouseId)
  }

  async getQueue(warehouseId: string): Promise<WarehouseReleaseQueueDto[]> {
    logger.info('Retrieving warehouse queue for %s', warehouseId)

    const queue = await WarehouseReleaseQueue.query()
      .where('warehouse_id', warehouseId)
      .andWhereIn('status', [
        WarehouseReleaseQueueStatus.WAITING,
        WarehouseReleaseQueueStatus.PROCESSING,
      ])
      .preload('order', (q) => {
        q.preload('customer')
      })
      .orderBy('position', 'asc')

    logger.info('Successfully retrieved warehouse queue for %s', warehouseId)
    return queue.map((entry) => ({
      id: entry.id,
      warehouseId: entry.warehouseId,
      customerOrderTrackingId: entry.customerOrderTrackingId,
      customerName: entry.order
        ? `${entry.order.customer.firstName} ${entry.order.customer.lastName}`
        : 'Unknown',
      trackingId:
        entry.order?.trackingId ?? `ORD-${String(entry.customerOrderTrackingId).padStart(6, '0')}`,
      status: entry.status as WarehouseReleaseQueueStatus,
      position: entry.position,
      startedAt: entry.startedAt?.toISO() ?? null,
      completedAt: entry.completedAt?.toISO() ?? null,
      createdAt: entry.createdAt?.toISO() ?? '',
      updatedAt: entry.updatedAt?.toISO() ?? '',
    }))
  }

  async broadcastQueueUpdate(warehouseId: string) {
    try {
      const queue = await this.getQueue(warehouseId)

      // Transmit payload must not include undefined values.
      const broadcastQueue: Array<Record<string, string | number | null>> = queue.map((entry) => ({
        id: entry.id,
        warehouseId: entry.warehouseId,
        customerOrderTrackingId: entry.customerOrderTrackingId,
        customerName: entry.customerName ?? null,
        trackingId: entry.trackingId ?? null,
        status: entry.status,
        position: entry.position,
        startedAt: entry.startedAt,
        completedAt: entry.completedAt,
        createdAt: entry.createdAt,
        updatedAt: entry.updatedAt,
      }))

      transmit.broadcast(`releasing/queue/${warehouseId}`, broadcastQueue as any)
      logger.info('Broadcasted queue update for warehouse %s via Transmit', warehouseId)
    } catch (err) {
      logger.error('Failed to broadcast queue update for warehouse %s', warehouseId, err)
    }
  }
}
