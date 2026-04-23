import { inject } from '@adonisjs/core'
import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import logger from '@adonisjs/core/services/logger'
import CustomerOrder from '#models/customer_order'
import RefundRequest from '#models/refund_request'
import RefundRequestItem from '#models/refund_request_item'
import CustomerOrderItem from '#models/customer_order_item'
import OrderStatusHistory from '#models/order_status_history'
import PaymentApproval from '#models/payment_approval'
import StocksService from '#services/stocks_service'
import WalletsService from '#services/wallets_service'
import { NotificationsService } from '#services/notifications_service'
import {
  RefundRequestStatus,
  CustomerOrderStatus,
  SupplyType,
  StockMovementTransaction,
  StockMovementReference,
  PaymentApprovalStatus,
  PaymentApprovalType,
} from '@pentacore/models'
import {
  RefundRequestCreateRequest,
  RefundRequestUpdateRequest,
  RefundRequestIndexRequest,
  RefundRequestConfirmReturnRequest,
  RefundRequestConfirmPayoutRequest,
} from '@pentacore/validators'

@inject()
export class RefundRequestsService {
  constructor(
    protected stocks: StocksService,
    protected notifications: NotificationsService,
    protected wallets: WalletsService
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
      receivedBy: refund.received_by || refund.receivedBy,
      receivedAt: refund.received_at || refund.receivedAt,
      payoutConfirmedBy: refund.payout_confirmed_by || refund.payoutConfirmedBy,
      payoutConfirmedAt: refund.payout_confirmed_at || refund.payoutConfirmedAt,
      returnTrackingNumber: refund.return_tracking_number || refund.returnTrackingNumber,
      returnCourier: refund.return_courier || refund.returnCourier,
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
            condition: item.condition,
            isRestocked: item.is_restocked ?? item.isRestocked ?? false,
            createdAt: item.created_at || item.createdAt,
            updatedAt: item.updated_at || item.updatedAt,
          }))
        : undefined,
    }
  }

  /** Rescue helper: preload orderItem via explicit query to work around BigInt mismatch. */
  private async rescueOrderItems(
    items: RefundRequestItem[],
    trx?: typeof db extends { transaction: (...args: any[]) => infer T } ? Awaited<T> : never
  ) {
    for (const item of items) {
      if (!item.orderItem) {
        const query = trx
          ? CustomerOrderItem.query({ client: trx as any })
          : CustomerOrderItem.query()
        const rescued = await query
          .where('id', Number(item.orderItemId))
          .preload('variation', (v) => v.preload('product'))
          .first()
        if (rescued) {
          item.orderItem = rescued as any
        }
      }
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
    await this.rescueOrderItems(refundRequest.items)

    return this.formatPayload(refundRequest) as RefundRequest
  }

  async store(request: RefundRequestCreateRequest, customerId: string) {
    logger.info('RefundRequestsService store called', { orderId: request.orderId, customerId })
    const trx = await db.transaction()

    try {
      const order = await CustomerOrder.query({ client: trx })
        .where('id', request.orderId)
        .preload('statusHistory')
        .preload('items')
        .firstOrFail()

      const allowedStatuses = [CustomerOrderStatus.DELIVERED, CustomerOrderStatus.COMPLETED]
      if (!allowedStatuses.includes(order.status as CustomerOrderStatus)) {
        throw new Error(`Order ${request.orderId} cannot be refunded: status is ${order.status}`)
      }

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

      const orderItems = await CustomerOrderItem.query({ client: trx })
        .where('order_id', order.id)
        .whereIn(
          'id',
          request.items.map((i) => i.orderItemId)
        )

      // Calculate refund amount proportionally from the order total paid
      const orderTotalAmount = Number(order.totalAmount ?? 0)
      const orderItemsTotal = orderItems.reduce(
        (sum, oi) => sum + Number(oi.unitPrice) * oi.quantity,
        0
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

        // Proportional refund: item's share of total paid (accounts for discounts/coupons)
        const itemLineTotal = Number(orderItem.unitPrice) * orderItem.quantity
        const proportion = orderItemsTotal > 0 ? itemLineTotal / orderItemsTotal : 0
        const refundAmount =
          orderItemsTotal > 0
            ? (orderTotalAmount * proportion * item.quantity) / orderItem.quantity
            : Number(orderItem.unitPrice) * item.quantity

        return {
          refundRequestId: refundRequest.id,
          orderItemId: orderItem.id,
          quantity: item.quantity,
          refundAmount: refundAmount.toFixed(2),
        }
      })

      await RefundRequestItem.createMany(itemsToCreate, { client: trx })

      const totalRefundValue = itemsToCreate.reduce(
        (sum, item) => sum + Number(item.refundAmount),
        0
      )
      refundRequest.totalRefund = totalRefundValue.toFixed(2)
      await refundRequest.useTransaction(trx).save()

      await OrderStatusHistory.create(
        {
          orderId: order.id,
          status: CustomerOrderStatus.FOR_RETURN,
        },
        { client: trx }
      )

      await trx.commit()
      logger.info('Refund request created', { id: refundRequest.id })

      await refundRequest.load('items', (q) =>
        q.preload('orderItem', (oi) => oi.preload('variation', (v) => v.preload('product')))
      )
      await refundRequest.load('order', (q) => q.preload('statusHistory'))
      await refundRequest.load('customer')
      await this.rescueOrderItems(refundRequest.items)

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
      await RefundRequestItem.query({ client: trx }).where('refund_request_id', id).delete()

      const order = await CustomerOrder.query({ client: trx })
        .where('id', refundRequest.orderId)
        .preload('statusHistory', (q) => q.orderBy('created_at', 'desc'))
        .first()

      if (order) {
        const previousStatusRecord = order.statusHistory.find(
          (h) => h.status !== CustomerOrderStatus.FOR_RETURN
        )

        if (previousStatusRecord) {
          await OrderStatusHistory.create(
            {
              orderId: order.id,
              status: previousStatusRecord.status,
            },
            { client: trx }
          )
        }
      }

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
          const rescued = await CustomerOrderItem.query({ client: trx })
            .where('id', Number(item.orderItemId))
            .first()
          if (rescued) item.orderItem = rescued as any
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
        : RefundRequestStatus.AWAITING_PAYOUT
      refundRequest.reviewedBy = employeeId
      if (data.refundMethod) refundRequest.refundMethod = data.refundMethod
      if (data.totalRefund) refundRequest.totalRefund = data.totalRefund
      await refundRequest.useTransaction(trx).save()

      // Unreserve only unreleased items (released items restocked on physical return)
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

      // If no physical return needed, the order transitions immediately
      if (refundRequest.status === RefundRequestStatus.AWAITING_PAYOUT) {
        const newOrderStatus = await this.resolveOrderReturnStatus(
          refundRequest.orderId,
          refundRequest.items,
          trx
        )
        await OrderStatusHistory.create(
          { orderId: refundRequest.orderId, status: newOrderStatus },
          { client: trx }
        )
      }

      await trx.commit()

      await refundRequest.load('items', (q) =>
        q.preload('orderItem', (oi) => oi.preload('variation', (v) => v.preload('product')))
      )
      await this.rescueOrderItems(refundRequest.items)

      const result = this.formatPayload(refundRequest) as RefundRequest

      if (refundRequest.customerId) {
        const order = refundRequest.order
        const trackingId = order?.trackingId ?? `#${refundRequest.orderId}`
        const notifContent = requiresPhysicalReturn
          ? `Your refund for Order ${trackingId} has been approved. Please return the items to complete the process.`
          : `Your refund for Order ${trackingId} has been approved and is awaiting payout.`

        this.notifications
          .create({
            userId: refundRequest.customerId,
            title: 'Refund Approved',
            content: notifContent,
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

  async confirmReturn(id: number, employeeId: string, data: RefundRequestConfirmReturnRequest) {
    logger.info('RefundRequestsService confirmReturn called', { id, employeeId })
    const trx = await db.transaction()

    try {
      const refundRequest = await RefundRequest.query({ client: trx })
        .where('id', id)
        .preload('items', (q) => q.preload('orderItem'))
        .preload('order', (q) => q.preload('statusHistory'))
        .firstOrFail()

      for (const item of refundRequest.items) {
        if (!item.orderItem) {
          const rescued = await CustomerOrderItem.query({ client: trx })
            .where('id', Number(item.orderItemId))
            .first()
          if (rescued) item.orderItem = rescued as any
        }
      }

      if (refundRequest.status !== RefundRequestStatus.AWAITING_RETURN) {
        throw new Error(
          `Cannot confirm return for refund request ${id}: status is ${refundRequest.status}, expected AWAITING_RETURN`
        )
      }

      refundRequest.status = RefundRequestStatus.AWAITING_PAYOUT
      refundRequest.receivedBy = employeeId
      refundRequest.receivedAt = DateTime.now()

      await refundRequest.useTransaction(trx).save()

      // Map incoming item conditions by orderItemId
      const conditionMap = new Map(data.items.map((i) => [i.orderItemId, i.condition]))

      for (const item of refundRequest.items) {
        const orderItem = item.orderItem
        const qtyToRefund = item.quantity
        const releasedQty = Math.min(orderItem.releasedQuantity, qtyToRefund)
        const condition = conditionMap.get(Number(item.orderItemId)) ?? SupplyType.GOOD

        // Save condition & mark as restocked
        item.condition = condition
        item.isRestocked = releasedQty > 0
        await item.useTransaction(trx).save()

        if (releasedQty > 0) {
          logger.info(
            'Refund return confirmation: restocking %d released items for variation %d as %s',
            releasedQty,
            orderItem.variationId,
            condition
          )
          await this.stocks.updateStock(
            refundRequest.order.warehouseId!,
            orderItem.variationId!,
            releasedQty,
            condition as SupplyType,
            StockMovementTransaction.RETURN,
            StockMovementReference.ReturnOrder,
            String(refundRequest.id),
            trx
          )
        }
      }

      // Resolve whether order is fully or partially returned
      const newOrderStatus = await this.resolveOrderReturnStatus(
        refundRequest.orderId,
        refundRequest.items,
        trx
      )
      await OrderStatusHistory.create(
        { orderId: refundRequest.orderId, status: newOrderStatus },
        { client: trx }
      )

      await trx.commit()

      await refundRequest.load('items', (q) =>
        q.preload('orderItem', (oi) => oi.preload('variation', (v) => v.preload('product')))
      )
      await this.rescueOrderItems(refundRequest.items)

      // Notify customer items were received
      if (refundRequest.customerId) {
        const order = refundRequest.order
        const trackingId = order?.trackingId ?? `#${refundRequest.orderId}`
        this.notifications
          .create({
            userId: refundRequest.customerId,
            title: 'Return Received',
            content: `We have received your returned items for Order ${trackingId}. Your refund will be processed shortly.`,
            actionUrl: `/orders`,
            notificationType: 'REFUND_RETURN_RECEIVED',
          })
          .catch((err) => logger.error({ err }, 'Failed to send return-received notification'))
      }

      return this.formatPayload(refundRequest) as RefundRequest
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }

  async confirmPayout(id: number, employeeId: string, data: RefundRequestConfirmPayoutRequest) {
    logger.info('RefundRequestsService confirmPayout called', { id, employeeId, data })
    const trx = await db.transaction()

    try {
      const refundRequest = await RefundRequest.query({ client: trx })
        .where('id', id)
        .preload('order', (q) => q.preload('statusHistory'))
        .firstOrFail()

      if (refundRequest.status !== RefundRequestStatus.AWAITING_PAYOUT) {
        throw new Error(
          `Cannot confirm payout for refund request ${id}: status is ${refundRequest.status}, expected AWAITING_PAYOUT`
        )
      }

      const totalRefund = Number(refundRequest.totalRefund ?? 0)

      if (data.payoutMethod === 'wallet') {
        // Immediate wallet credit
        logger.info('Refund payout: crediting wallet', {
          userId: refundRequest.customerId,
          amount: totalRefund,
        })
        await this.wallets.credit(
          refundRequest.customerId,
          totalRefund,
          `Refund for Order #${refundRequest.orderId}`,
          `refund-${refundRequest.id}`,
          trx
        )
      } else if (data.payoutMethod === 'xendit') {
        // Create a payment approval record for accounting / Xendit disbursement
        logger.info('Refund payout: creating Xendit payout approval record', {
          refundRequestId: id,
          amount: totalRefund,
        })
        await PaymentApproval.create(
          {
            targetType: PaymentApprovalType.REFUND,
            targetId: String(id),
            status: PaymentApprovalStatus.PENDING,
            requestedByUserId: employeeId,
            metadata: {
              refundRequestId: id,
              orderId: refundRequest.orderId,
              customerId: refundRequest.customerId,
              amount: totalRefund,
              note: data.payoutNote ?? null,
            },
          },
          { client: trx }
        )
      }

      refundRequest.status = RefundRequestStatus.COMPLETED
      refundRequest.payoutConfirmedBy = employeeId
      refundRequest.payoutConfirmedAt = DateTime.now()
      refundRequest.notes = data.payoutNote ?? refundRequest.notes
      await refundRequest.useTransaction(trx).save()

      await trx.commit()

      // Notify customer
      if (refundRequest.customerId) {
        const order = refundRequest.order
        const trackingId = order?.trackingId ?? `#${refundRequest.orderId}`
        const payoutDetail =
          data.payoutMethod === 'wallet'
            ? 'The refund has been credited to your E-Wallet.'
            : 'The refund is being processed via your original payment method.'

        this.notifications
          .create({
            userId: refundRequest.customerId,
            title: 'Refund Completed',
            content: `Your refund of ₱${totalRefund.toFixed(2)} for Order ${trackingId} has been processed. ${payoutDetail}`,
            actionUrl: `/orders`,
            notificationType: 'REFUND_COMPLETED',
          })
          .catch((err) => logger.error({ err }, 'Failed to send refund-completed notification'))
      }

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

    if (refundRequest.orderId) {
      await OrderStatusHistory.create({
        orderId: refundRequest.orderId,
        status: CustomerOrderStatus.COMPLETED,
      })
    }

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

  /**
   * Determines whether the parent order should become RETURNED or PARTIALLY_RETURNED
   * by checking if all items across all non-rejected refund requests have been returned.
   */
  private async resolveOrderReturnStatus(
    orderId: string,
    refundedItems: RefundRequestItem[],
    trx: any
  ): Promise<CustomerOrderStatus> {
    const order = await CustomerOrder.query({ client: trx })
      .where('id', orderId)
      .preload('items')
      .firstOrFail()

    const totalOrderQty = order.items.reduce((sum, i) => sum + i.quantity, 0)
    const totalRefundedQty = refundedItems.reduce((sum, i) => sum + i.quantity, 0)

    return totalRefundedQty >= totalOrderQty
      ? CustomerOrderStatus.RETURNED
      : CustomerOrderStatus.PARTIALLY_RETURNED
  }
}
