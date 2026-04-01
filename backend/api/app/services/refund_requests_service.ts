import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import logger from '@adonisjs/core/services/logger'
import CustomerOrder from '#models/customer_order'
import RefundRequest from '#models/refund_request'
import RefundRequestItem from '#models/refund_request_item'
import CustomerOrderItem from '#models/customer_order_item'
import OrderStatusHistory from '#models/order_status_history'
import StocksService from '#services/stocks_service'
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
  constructor(protected stocks: StocksService) {}

  async index(request: RefundRequestIndexRequest) {
    logger.info('RefundRequestsService index called', { request })
    const query = RefundRequest.query()
      .preload('order', (q) => q.preload('statusHistory'))
      .preload('customer')
      .preload('reviewer')

    if (request.orderId) {
      query.where('order_id', request.orderId)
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

    return await query.orderBy('created_at', 'desc').paginate(request.page, 10)
  }

  async show(id: number, customerId?: string) {
    logger.info('RefundRequestsService show called', { id, customerId })
    const query = RefundRequest.query()
      .where('id', id)
      .preload('order', (q) => q.preload('statusHistory'))
      .preload('customer')
      .preload('reviewer')
      .preload('items', (q) => q.preload('orderItem', (oi) => oi.preload('variation')))

    if (customerId) {
      query.where('customer_id', customerId)
    }

    return await query.firstOrFail()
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
          'variation_id',
          request.items.map((i) => i.variationId)
        )

      const itemsToCreate = request.items.map((item) => {
        const orderItem = orderItems.find((oi) => oi.variationId === item.variationId)
        if (!orderItem)
          throw new Error(`Variation ${item.variationId} not found in order ${order.id}`)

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

      await refundRequest.load('items')
      return refundRequest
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
    return refundRequest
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

      // Reset order status if no other active refund requests?
      // For simplicity, let's keep it FOR_RETURN or check if needed.

      await refundRequest.useTransaction(trx).delete()
      await trx.commit()
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }

  async approve(id: number, employeeId: string, data: { refundMethod?: string }) {
    logger.info('RefundRequestsService approve called', { id, employeeId })
    const trx = await db.transaction()

    try {
      const refundRequest = await RefundRequest.query({ client: trx })
        .where('id', id)
        .preload('items', (q) => q.preload('orderItem'))
        .preload('order', (q) => q.preload('statusHistory'))
        .firstOrFail()

      if (
        refundRequest.status !== RefundRequestStatus.PENDING &&
        refundRequest.status !== RefundRequestStatus.UNDER_REVIEW
      ) {
        throw new Error(`Cannot approve refund request ${id}: status is ${refundRequest.status}`)
      }

      refundRequest.status = RefundRequestStatus.APPROVED
      refundRequest.reviewedBy = employeeId
      if (data.refundMethod) refundRequest.refundMethod = data.refundMethod
      await refundRequest.useTransaction(trx).save()

      // Restock items
      for (const item of refundRequest.items) {
        await this.stocks.updateStock(
          refundRequest.order.warehouseId!,
          item.orderItem.variationId!,
          item.quantity,
          SupplyType.GOOD,
          StockMovementTransaction.RETURN,
          StockMovementReference.ReturnOrder,
          String(refundRequest.id),
          trx
        )
      }

      // Update order status to RETURNED via status history
      await OrderStatusHistory.create(
        {
          orderId: refundRequest.orderId,
          status: CustomerOrderStatus.RETURNED,
        },
        { client: trx }
      )

      await trx.commit()
      return refundRequest
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }

  async reject(id: number, employeeId: string) {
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
    await refundRequest.save()

    // Reset order status if rejected via status history
    if (refundRequest.orderId) {
      await OrderStatusHistory.create({
        orderId: refundRequest.orderId,
        status: CustomerOrderStatus.COMPLETED,
      })
    }

    return refundRequest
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
    return refundRequest
  }
}
