import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import logger from '@adonisjs/core/services/logger'
import CustomerOrder from '#models/customer_order'
import RefundRequest from '#models/refund_request'
import RefundRequestItem from '#models/refund_request_item'
import CustomerOrderItem from '#models/customer_order_item'
import OrderStatusHistory from '#models/order_status_history'
import StocksService from '#services/stocks_service'
import { NotificationsService } from '#services/notifications_service'
import {
  RefundRequestStatus,
  CustomerOrderStatus,
  SupplyType,
  StockMovementTransaction,
  StockMovementReference,
} from '@pentacore/models'
import {
  RefundRequestCreateRequest,
  RefundRequestUpdateRequest,
  RefundRequestIndexRequest,
} from '@pentacore/validators'

@inject()
export class RefundRequestsService {
  constructor(
    protected stocks: StocksService,
    protected notifications: NotificationsService
  ) {}

  private formatPayload(model: any) {
    if (!model) return model
    let refund = model
    if (typeof model.toJSON === 'function') {
      refund = model.toJSON()
    }
    return {
      ...refund,
      id: Number(refund.id),
      orderId: refund.order_id || refund.orderId,
      customerId: refund.customer_id || refund.customerId,
      refundType: refund.refund_type || refund.refundType,
      totalRefund: refund.total_refund || refund.totalRefund,
      refundMethod: refund.refund_method || refund.refundMethod,
      reviewedBy: refund.reviewed_by || refund.reviewedBy,
      createdAt: refund.created_at || refund.createdAt,
      updatedAt: refund.updated_at || refund.updatedAt,
      reason: refund.reason,
      status: refund.status,
      notes: refund.notes ?? null,
      order: refund.order
        ? {
            ...refund.order,
            trackingIdNumber: refund.order.tracking_id_number || refund.order.trackingIdNumber,
            trackingId:
              refund.order.trackingId ||
              `SO-${String(refund.order.tracking_id_number || '').padStart(6, '0')}`,
          }
        : undefined,
      customer: refund.customer ? { ...refund.customer } : undefined,
      items: refund.items
        ? refund.items.map((item: any) => ({
            ...item,
            id: Number(item.id),
            refundRequestId: Number(item.refund_request_id || item.refundRequestId),
            orderItemId: Number(item.order_item_id || item.orderItemId),
            refundAmount: item.refund_amount || item.refundAmount,
            createdAt: item.created_at || item.createdAt,
            updatedAt: item.updated_at || item.updatedAt,
          }))
        : undefined,
    }
  }

  async index(request: RefundRequestIndexRequest) {
    logger.info('RefundRequestsService index called', { request })
    const query = RefundRequest.query()
      .preload('order', (q) => q.preload('statusHistory'))
      .preload('customer')
      .preload('reviewer')

    if (request.orderId) {
      query.where('order_id', request.orderId)
    }

    if (request.query) {
      const searchTerm = request.query.toLowerCase()
      // Matches "po-123" or "po-000123" or just "123"
      const poMatch = searchTerm.match(/^po-?(\d+)$/)
      const rawNum = poMatch ? poMatch[1] : /^\d+$/.test(searchTerm) ? searchTerm : null

      query.where((builder) => {
        if (rawNum) {
          builder.whereHas('order', (orderQuery) => {
            orderQuery.where('tracking_id_number', Number.parseInt(rawNum, 10))
          })
        }

        builder.orWhereHas('customer', (customerQuery) => {
          customerQuery
            .whereILike('email', `%${searchTerm}%`)
            .orWhereILike('first_name', `%${searchTerm}%`)
            .orWhereILike('last_name', `%${searchTerm}%`)
        })

        // Also search by internal ID if it's a number
        if (!Number.isNaN(Number(searchTerm))) {
          builder.orWhere('id', Number(searchTerm))
        }
      })
    }

    if (request.customerId) {
      query.where('customer_id', request.customerId)
    }

    if (request.status) {
      query.where('status', request.status)
    }

    if (request.from) {
      query.where('created_at', '>=', request.from)
    }

    if (request.to) {
      query.where('created_at', '<=', request.to)
    }

    const paginated = await query.orderBy('created_at', 'desc').paginate(request.page, 10)
    const json = paginated.toJSON()

    // Cast IDs and remap properties in the paginated results
    json.data = json.data.map((refund: any) => this.formatPayload(refund))

    return json
  }

  async show(id: number, customerId?: string) {
    logger.info('RefundRequestsService show called', { id, customerId })
    const query = RefundRequest.query()
      .where('id', id)
      .preload('order', (q) => q.preload('statusHistory'))
      .preload('customer')
      .preload('reviewer')
      .preload('items', (q) =>
        q.preload('orderItem', (oi) => oi.preload('variation', (v) => v.preload('product')))
      )

    if (customerId) {
      query.where('customer_id', customerId)
    }

    const refundRequest = await query.firstOrFail()

    // Rescue: If orderItem is null due to BigInt/Integer type mismatch, manually fetch and attach
    for (const item of refundRequest.items) {
      if (!item.orderItem) {
        const rescuedOrderItem = await CustomerOrderItem.query()
          .where('id', Number(item.orderItemId))
          .preload('variation', (v) => v.preload('product'))
          .first()
        if (rescuedOrderItem) {
          item.orderItem = rescuedOrderItem as any
        }
      }
    }

    // Explicit Serialization Mapping
    return this.formatPayload(refundRequest) as RefundRequest
  }

  async store(request: RefundRequestCreateRequest, customerId: string) {
    logger.info('RefundRequestsService store called', { orderId: request.orderId, customerId })
    const trx = await db.transaction()

    try {
      const order = await CustomerOrder.query({ client: trx })
        .where('id', request.orderId)
        .preload('statusHistory')
        .firstOrFail()

      // Validate order status — only DELIVERED or COMPLETED orders can be refunded
      const allowedStatuses = [CustomerOrderStatus.DELIVERED, CustomerOrderStatus.COMPLETED]
      if (!allowedStatuses.includes(order.status as CustomerOrderStatus)) {
        throw new Error(`Order ${request.orderId} cannot be refunded: status is ${order.status}`)
      }

      // Create refund request
      const refundRequest = await RefundRequest.create(
        {
          orderId: order.id,
          customerId,
          refundType: request.refundType,
          status: RefundRequestStatus.PENDING,
          reason: request.reason,
          totalRefund: '0',
        },
        { client: trx }
      )

      // Create items
      const orderItems = await CustomerOrderItem.query({ client: trx })
        .where('order_id', order.id)
        .whereIn(
          'id',
          request.items.map((i) => i.orderItemId)
        )

      const itemsToCreate = request.items.map((item) => {
        const orderItem = orderItems.find((oi) => Number(oi.id) === item.orderItemId)
        if (!orderItem)
          throw new Error(`Order item ${item.orderItemId} not found in order ${order.id}`)

        if (item.quantity > orderItem.quantity) {
          throw new Error(
            `Refund quantity ${item.quantity} exceeds order item quantity ${orderItem.quantity}`
          )
        }

        const refundAmount = Number.parseFloat(orderItem.unitPrice) * item.quantity

        return {
          refundRequestId: refundRequest.id,
          orderItemId: orderItem.id,
          quantity: item.quantity,
          refundAmount: String(refundAmount),
        }
      })

      await RefundRequestItem.createMany(itemsToCreate, { client: trx })

      // Initial total calculation
      const totalRefundValue = itemsToCreate.reduce(
        (sum, item) => sum + Number(item.refundAmount),
        0
      )
      refundRequest.totalRefund = String(totalRefundValue)
      await refundRequest.useTransaction(trx).save()

      // Update order status to FOR_RETURN via status history
      await OrderStatusHistory.create(
        {
          orderId: order.id,
          status: CustomerOrderStatus.FOR_RETURN,
        },
        { client: trx }
      )

      await trx.commit()
      logger.info('Refund request created', { id: refundRequest.id })

      // Reload with deep preloads
      await refundRequest.load('items', (q) =>
        q.preload('orderItem', (oi) => oi.preload('variation', (v) => v.preload('product')))
      )
      await refundRequest.load('order', (q) => q.preload('statusHistory'))
      await refundRequest.load('customer')

      // Rescue: If orderItem is null due to BigInt/Integer type mismatch, manually fetch and attach
      for (const item of refundRequest.items) {
        if (!item.orderItem) {
          const rescuedOrderItem = await CustomerOrderItem.query()
            .where('id', Number(item.orderItemId))
            .preload('variation', (v) => v.preload('product'))
            .first()
          if (rescuedOrderItem) {
            item.orderItem = rescuedOrderItem as any
          }
        }
      }

      // Explicit Serialization Mapping
      return this.formatPayload(refundRequest) as RefundRequest
    } catch (error) {
      await trx.rollback()
      logger.error('Failed to create refund request', error)
      throw error
    }
  }

  async update(id: number, request: RefundRequestUpdateRequest) {
    logger.info('RefundRequestsService update called', { id })
    const refundRequest = await RefundRequest.findOrFail(id)

    if (refundRequest.status !== RefundRequestStatus.PENDING) {
      throw new Error(`Cannot update refund request ${id}: status is ${refundRequest.status}`)
    }

    if (request.reason !== undefined) refundRequest.reason = request.reason
    if (request.refundType !== undefined) refundRequest.refundType = request.refundType

    await refundRequest.save()
    return this.formatPayload(refundRequest) as RefundRequest
  }

  async destroy(id: number) {
    logger.info('RefundRequestsService destroy called', { id })
    const refundRequest = await RefundRequest.findOrFail(id)

    if (refundRequest.status !== RefundRequestStatus.PENDING) {
      throw new Error(`Cannot delete refund request ${id}: status is ${refundRequest.status}`)
    }

    const trx = await db.transaction()
    try {
      // 1. Delete associated items
      await RefundRequestItem.query({ client: trx }).where('refund_request_id', id).delete()

      // 2. Reconcile order status
      const order = await CustomerOrder.query({ client: trx })
        .where('id', refundRequest.orderId)
        .preload('statusHistory', (q) => q.orderBy('created_at', 'desc'))
        .first()

      if (order) {
        // Find the last status that WASN'T "for return"
        const previousStatusRecord = order.statusHistory.find(
          (h) => h.status !== CustomerOrderStatus.FOR_RETURN
        )

        if (previousStatusRecord) {
          // Add a new history record for the reversion.
          // The CustomerOrder's 'status' computed property will automatically reflect this.
          await OrderStatusHistory.create(
            {
              orderId: order.id,
              status: previousStatusRecord.status,
            },
            { client: trx }
          )
        }
      }

      // 3. Delete the refund request itself
      await refundRequest.useTransaction(trx).delete()

      await trx.commit()
    } catch (error) {
      await trx.rollback()
      logger.error('Failed to cancel refund request and reconcile order status', error)
      throw error
    }
  }

  async approve(
    id: number,
    employeeId: string,
    data: { refundMethod?: string; totalRefund?: string }
  ) {
    logger.info('RefundRequestsService approve called', { id, employeeId })
    const trx = await db.transaction()

    try {
      const refundRequest = await RefundRequest.query({ client: trx })
        .where('id', id)
        .preload('items', (q) => q.preload('orderItem'))
        .preload('order', (q) => q.preload('statusHistory'))
        .firstOrFail()

      for (const item of refundRequest.items) {
        if (!item.orderItem) {
          const rescuedOrderItem = await CustomerOrderItem.query({ client: trx })
            .where('id', Number(item.orderItemId))
            .first()
          if (rescuedOrderItem) {
            item.orderItem = rescuedOrderItem as any
          }
        }
      }

      if (
        refundRequest.status !== RefundRequestStatus.PENDING &&
        refundRequest.status !== RefundRequestStatus.UNDER_REVIEW
      ) {
        throw new Error(`Cannot approve refund request ${id}: status is ${refundRequest.status}`)
      }

      let requiresPhysicalReturn = false
      for (const item of refundRequest.items) {
        const releasedQty = Math.min(item.orderItem.releasedQuantity, item.quantity)
        if (releasedQty > 0) {
          requiresPhysicalReturn = true
          break
        }
      }

      refundRequest.status = requiresPhysicalReturn
        ? RefundRequestStatus.AWAITING_RETURN
        : RefundRequestStatus.APPROVED
      refundRequest.reviewedBy = employeeId
      if (data.refundMethod) refundRequest.refundMethod = data.refundMethod
      if (data.totalRefund) refundRequest.totalRefund = data.totalRefund
      // notes remains null for approved requests
      await refundRequest.useTransaction(trx).save()

      // Unreserve only unreleased items.
      // Released items will be restocked later in the confirmReturn workflow.
      for (const item of refundRequest.items) {
        const orderItem = item.orderItem
        const qtyToRefund = item.quantity
        const releasedQty = Math.min(orderItem.releasedQuantity, qtyToRefund)
        const unreleasedQty = qtyToRefund - releasedQty

        if (unreleasedQty > 0) {
          logger.info(
            'Refund approval: unreserving %d unreleased items for variation %d',
            unreleasedQty,
            orderItem.variationId
          )
          await this.stocks.unreserveStock(
            refundRequest.order.warehouseId!,
            orderItem.variationId!,
            unreleasedQty,
            trx,
            { allowPartial: true }
          )
        }
      }

      // Update order status to RETURNED via status history only if it's fully APPROVED
      if (refundRequest.status === RefundRequestStatus.APPROVED) {
        await OrderStatusHistory.create(
          {
            orderId: refundRequest.orderId,
            status: CustomerOrderStatus.RETURNED,
          },
          { client: trx }
        )
      }

      await trx.commit()

      // Rescue: If orderItem is null due to BigInt/Integer type mismatch, manually fetch and attach
      await refundRequest.load('items', (q) =>
        q.preload('orderItem', (oi) => oi.preload('variation', (v) => v.preload('product')))
      )
      for (const item of refundRequest.items) {
        if (!item.orderItem) {
          const rescuedOrderItem = await CustomerOrderItem.query()
            .where('id', Number(item.orderItemId))
            .preload('variation', (v) => v.preload('product'))
            .first()
          if (rescuedOrderItem) {
            item.orderItem = rescuedOrderItem as any
          }
        }
      }

      // Explicit Serialization Mapping
      const result = this.formatPayload(refundRequest) as RefundRequest

      // Notify customer about refund approval (fire-and-forget)
      if (refundRequest.customerId) {
        const order = refundRequest.order
        const trackingId = order?.trackingId ?? `#${refundRequest.orderId}`
        this.notifications
          .create({
            userId: refundRequest.customerId,
            title: 'Refund Approved',
            content: `Your refund request for Order ${trackingId} has been formally approved.`,
            actionUrl: `/orders`,
            notificationType: 'REFUND_APPROVED',
          })
          .catch((err) => logger.error({ err }, 'Failed to send refund-approved notification'))
      }

      return result
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }

  async confirmReturn(id: number, employeeId: string) {
    logger.info('RefundRequestsService confirmReturn called', { id, employeeId })
    const trx = await db.transaction()

    try {
      const refundRequest = await RefundRequest.query({ client: trx })
        .where('id', id)
        .preload('items', (q) => q.preload('orderItem'))
        .preload('order', (q) => q.preload('statusHistory'))
        .firstOrFail()

      // Rescue: If orderItem is null due to BigInt/Integer type mismatch
      for (const item of refundRequest.items) {
        if (!item.orderItem) {
          const rescuedOrderItem = await CustomerOrderItem.query({ client: trx })
            .where('id', Number(item.orderItemId))
            .first()
          if (rescuedOrderItem) {
            item.orderItem = rescuedOrderItem as any
          }
        }
      }

      if (refundRequest.status !== RefundRequestStatus.AWAITING_RETURN) {
        throw new Error(
          `Cannot confirm return for refund request ${id}: status is ${refundRequest.status}, expected AWAITING_RETURN`
        )
      }

      refundRequest.status = RefundRequestStatus.APPROVED
      await refundRequest.useTransaction(trx).save()

      // Perform the restock for all released items
      for (const item of refundRequest.items) {
        const orderItem = item.orderItem
        const qtyToRefund = item.quantity
        const releasedQty = Math.min(orderItem.releasedQuantity, qtyToRefund)

        if (releasedQty > 0) {
          logger.info(
            'Refund return confirmation: restocking %d released items for variation %d',
            releasedQty,
            orderItem.variationId
          )
          await this.stocks.updateStock(
            refundRequest.order.warehouseId!,
            orderItem.variationId!,
            releasedQty,
            SupplyType.GOOD,
            StockMovementTransaction.RETURN,
            StockMovementReference.ReturnOrder,
            String(refundRequest.id),
            trx
          )
        }
      }

      // Update order status to RETURNED
      await OrderStatusHistory.create(
        {
          orderId: refundRequest.orderId,
          status: CustomerOrderStatus.RETURNED,
        },
        { client: trx }
      )

      await trx.commit()

      // Rescue: If orderItem is null due to BigInt/Integer type mismatch, manually fetch and attach
      await refundRequest.load('items', (q) =>
        q.preload('orderItem', (oi) => oi.preload('variation', (v) => v.preload('product')))
      )
      for (const item of refundRequest.items) {
        if (!item.orderItem) {
          const rescuedOrderItem = await CustomerOrderItem.query()
            .where('id', Number(item.orderItemId))
            .preload('variation', (v) => v.preload('product'))
            .first()
          if (rescuedOrderItem) {
            item.orderItem = rescuedOrderItem as any
          }
        }
      }

      // Explicit Serialization Mapping
      return this.formatPayload(refundRequest) as RefundRequest
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }

  async reject(id: number, employeeId: string, data?: { reason?: string }) {
    logger.info('RefundRequestsService reject called', { id, employeeId })
    const refundRequest = await RefundRequest.findOrFail(id)

    if (
      refundRequest.status !== RefundRequestStatus.PENDING &&
      refundRequest.status !== RefundRequestStatus.UNDER_REVIEW
    ) {
      throw new Error(`Cannot reject refund request ${id}: status is ${refundRequest.status}`)
    }

    refundRequest.status = RefundRequestStatus.REJECTED
    refundRequest.reviewedBy = employeeId
    refundRequest.notes = data?.reason ?? null
    await refundRequest.save()

    // Reset order status if rejected via status history
    if (refundRequest.orderId) {
      await OrderStatusHistory.create({
        orderId: refundRequest.orderId,
        status: CustomerOrderStatus.COMPLETED,
      })
    }

    // Notify the customer about the refund rejection (fire-and-forget)
    if (refundRequest.customerId) {
      const order = await CustomerOrder.query()
        .where('id', refundRequest.orderId)
        .preload('statusHistory')
        .first()
      const trackingId = order?.trackingId ?? `#${refundRequest.orderId}`
      this.notifications
        .create({
          userId: refundRequest.customerId,
          title: 'Refund Rejected',
          content: `Your refund request for Order ${trackingId} has been rejected. Please review the refund notes for details.`,
          actionUrl: `/orders`,
          notificationType: 'REFUND_REJECTED',
        })
        .catch((err) => logger.error({ err }, 'Failed to send refund-rejected notification'))
    }

    return this.formatPayload(refundRequest) as RefundRequest
  }

  async markAsUnderReview(id: number) {
    logger.info('RefundRequestsService markAsUnderReview called', { id })
    const refundRequest = await RefundRequest.findOrFail(id)

    if (refundRequest.status !== RefundRequestStatus.PENDING) {
      // If already under_review, just return without error
      if (refundRequest.status === RefundRequestStatus.UNDER_REVIEW) {
        return this.formatPayload(refundRequest) as RefundRequest
      }
      throw new Error(
        `Cannot mark refund request ${id} as under review: status is ${refundRequest.status}`
      )
    }

    refundRequest.status = RefundRequestStatus.UNDER_REVIEW
    await refundRequest.save()

    return this.formatPayload(refundRequest) as RefundRequest
  }

  async complete(id: number) {
    logger.info('RefundRequestsService complete called', { id })
    const refundRequest = await RefundRequest.findOrFail(id)

    if (refundRequest.status !== RefundRequestStatus.APPROVED) {
      throw new Error(
        `Cannot complete refund request ${id}: status is ${refundRequest.status}, expected APPROVED`
      )
    }

    refundRequest.status = RefundRequestStatus.COMPLETED
    await refundRequest.save()

    // Notify the customer about the refund completion (fire-and-forget)
    if (refundRequest.customerId) {
      const order = await CustomerOrder.query()
        .where('id', refundRequest.orderId)
        .preload('statusHistory')
        .first()
      const trackingId = order?.trackingId ?? `#${refundRequest.orderId}`
      this.notifications
        .create({
          userId: refundRequest.customerId,
          title: 'Refund Completed',
          content: `Your refund for Order ${trackingId} has been fully processed and completed.`,
          actionUrl: `/orders`,
          notificationType: 'REFUND_COMPLETED',
        })
        .catch((err) => logger.error({ err }, 'Failed to send refund-completed notification'))
    }

    return this.formatPayload(refundRequest) as RefundRequest
  }
}
