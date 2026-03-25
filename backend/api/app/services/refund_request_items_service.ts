import { inject } from '@adonisjs/core'
import logger from '@adonisjs/core/services/logger'
import RefundRequest from '#models/refund_request'
import RefundRequestItem from '#models/refund_request_item'
import CustomerOrderItem from '#models/customer_order_item'
import { RefundRequestStatus } from '@pentacore/models'
import {
  RefundRequestItemCreateRequest,
  RefundRequestItemUpdateRequest,
} from '@pentacore/validators'

@inject()
export class RefundRequestItemsService {
  async store(refundRequestId: number, request: RefundRequestItemCreateRequest) {
    logger.info('RefundRequestItemsService store called', {
      refundRequestId,
      variationId: request.variationId,
    })

    const refundRequest = await RefundRequest.findOrFail(refundRequestId)

    if (refundRequest.status !== RefundRequestStatus.PENDING) {
      throw new Error(
        `Cannot add items to refund request ${refundRequestId}: status is ${refundRequest.status}`
      )
    }

    const orderItem = await CustomerOrderItem.query()
      .where('order_id', refundRequest.orderId)
      .where('variation_id', request.variationId)
      .firstOrFail()

    if (request.quantity > orderItem.quantity) {
      throw new Error(
        `Refund quantity ${request.quantity} exceeds order item quantity ${orderItem.quantity}`
      )
    }

    const refundAmount = Number.parseFloat(orderItem.unitPrice) * request.quantity

    const item = await RefundRequestItem.create({
      refundRequestId,
      orderItemId: orderItem.id,
      quantity: request.quantity,
      refundAmount: String(refundAmount),
    })

    await this.recalculateRefundTotal(refundRequest)

    logger.info('Refund request item added', { itemId: item.id, refundRequestId })
    return item
  }

  async update(refundRequestId: number, id: number, request: RefundRequestItemUpdateRequest) {
    logger.info('RefundRequestItemsService update called', { id, refundRequestId })

    const item = await RefundRequestItem.findOrFail(id)
    if (item.refundRequestId !== refundRequestId) {
      throw new Error(`Item ${id} does not belong to refund request ${refundRequestId}`)
    }

    const refundRequest = await RefundRequest.findOrFail(refundRequestId)
    if (refundRequest.status !== RefundRequestStatus.PENDING) {
      throw new Error(
        `Cannot update items on refund request ${refundRequestId}: status is ${refundRequest.status}`
      )
    }

    if (request.quantity !== undefined) {
      const orderItem = await CustomerOrderItem.findOrFail(item.orderItemId)
      if (request.quantity > orderItem.quantity) {
        throw new Error(
          `Refund quantity ${request.quantity} exceeds order item quantity ${orderItem.quantity}`
        )
      }

      item.quantity = request.quantity
      item.refundAmount = String(Number.parseFloat(orderItem.unitPrice) * request.quantity)
      await item.save()
      await this.recalculateRefundTotal(refundRequest)
    }

    logger.info('Refund request item updated', { itemId: item.id, refundRequestId })
    return item
  }

  async destroy(refundRequestId: number, id: number) {
    logger.info('RefundRequestItemsService destroy called', { id, refundRequestId })

    const item = await RefundRequestItem.findOrFail(id)
    if (item.refundRequestId !== refundRequestId) {
      throw new Error(`Item ${id} does not belong to refund request ${refundRequestId}`)
    }

    const refundRequest = await RefundRequest.findOrFail(refundRequestId)
    if (refundRequest.status !== RefundRequestStatus.PENDING) {
      throw new Error(
        `Cannot remove items from refund request ${refundRequestId}: status is ${refundRequest.status}`
      )
    }

    await item.delete()
    await this.recalculateRefundTotal(refundRequest)

    logger.info('Refund request item removed', { itemId: id, refundRequestId })
  }

  private async recalculateRefundTotal(refundRequest: RefundRequest) {
    const items = await RefundRequestItem.query().where(
      'refund_request_id',
      Number(refundRequest.id)
    )

    const totalRefund = items.reduce((sum, item) => sum + Number(item.refundAmount), 0)
    refundRequest.totalRefund = String(totalRefund)
    await refundRequest.save()
  }
}
