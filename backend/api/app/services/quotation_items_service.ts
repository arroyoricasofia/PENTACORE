import Variation from '#models/variation'
import { CustomerOrderStatus } from '@pentacore/models'
import { QuotationItemCreateRequest, QuotationItemUpdateRequest } from '@pentacore/validators'
import AuditService from '#services/audit_service'
import type User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import CustomerOrderItem from '#models/customer_order_item'
import logger from '@adonisjs/core/services/logger'
import CustomerOrder from '#models/customer_order'
import { inject } from '@adonisjs/core'

@inject()
export class QuotationItemsService {
  constructor(protected audit: AuditService) {}
  async store(
    quotationId: string,
    request: QuotationItemCreateRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('QuotationItemsService store called', {
      quotationId,
      variationId: request.variationId,
    })

    const order = await CustomerOrder.query()
      .where('id', quotationId)
      .preload('statusHistory', (q) => q.orderBy('created_at', 'desc'))
      .firstOrFail()

    if (order.status !== CustomerOrderStatus.PENDING_PAYMENT) {
      throw new Error(`Cannot add items to quotation ${quotationId}: status is ${order.status}`)
    }

    const variation = await Variation.findOrFail(request.variationId)
    const price = request.customPrice ?? variation.price ?? 0
    const itemSubtotal = price * request.quantity

    const item = await CustomerOrderItem.create({
      orderId: quotationId,
      variationId: request.variationId,
      quantity: request.quantity,
      unitPrice: price.toFixed(2),
      subtotal: itemSubtotal.toFixed(2),
      discountTotal: '0.00',
      totalAmount: itemSubtotal.toFixed(2),
      supply: request.supply,
      releasedQuantity: 0,
    })

    await this.recalculateOrderTotals(order)

    logger.info('Quotation item added', { itemId: item.id, orderId: order.id })

    if (actor) {
      await this.audit.log(actor, {
        event: 'quotation.item_added',
        auditableType: 'CustomerOrderItem',
        auditableId: item.id.toString(),
        newValues: item.toJSON(),
        ctx,
      })
    }

    return item
  }

  async update(
    quotationId: string,
    id: number,
    request: QuotationItemUpdateRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('QuotationItemsService update called', { id, quotationId })

    const item = await CustomerOrderItem.findOrFail(id)
    const oldValues = item.toJSON()
    if (item.orderId !== quotationId) {
      throw new Error(`Item ${id} does not belong to quotation ${quotationId}`)
    }

    const order = await CustomerOrder.query()
      .where('id', item.orderId!)
      .preload('statusHistory', (q) => q.orderBy('created_at', 'desc'))
      .firstOrFail()

    if (order.status !== CustomerOrderStatus.PENDING_PAYMENT) {
      throw new Error(
        `Cannot update items on quotation ${item.orderId!}: status is ${order.status}`
      )
    }

    if (request.supply !== undefined) item.supply = request.supply

    if (request.quantity !== undefined || request.customPrice !== undefined) {
      const quantity = request.quantity ?? item.quantity
      let price: number

      if (request.customPrice !== undefined) {
        price = request.customPrice
      } else {
        price = Number.parseFloat(item.unitPrice)
      }

      const itemSubtotal = price * quantity

      item.quantity = quantity
      item.unitPrice = price.toFixed(2)
      item.subtotal = itemSubtotal.toFixed(2)
      item.totalAmount = itemSubtotal.toFixed(2)
    }

    await item.save()
    await this.recalculateOrderTotals(order)

    logger.info('Quotation item updated', { itemId: item.id, orderId: order.id })

    if (actor) {
      await this.audit.log(actor, {
        event: 'quotation.item_updated',
        auditableType: 'CustomerOrderItem',
        auditableId: item.id.toString(),
        oldValues,
        newValues: item.toJSON(),
        ctx,
      })
    }

    return item
  }

  async destroy(quotationId: string, id: number, actor?: User, ctx?: HttpContext) {
    logger.info('QuotationItemsService destroy called', { id, quotationId })

    const item = await CustomerOrderItem.findOrFail(id)
    if (item.orderId !== quotationId) {
      throw new Error(`Item ${id} does not belong to quotation ${quotationId}`)
    }

    const order = await CustomerOrder.query()
      .where('id', item.orderId!)
      .preload('statusHistory', (q) => q.orderBy('created_at', 'desc'))
      .firstOrFail()

    if (order.status !== CustomerOrderStatus.PENDING_PAYMENT) {
      throw new Error(
        `Cannot remove items from quotation ${item.orderId!}: status is ${order.status}`
      )
    }

    const oldValues = item.toJSON()
    await item.delete()
    await this.recalculateOrderTotals(order)

    logger.info('Quotation item removed', { itemId: id, orderId: order.id })

    if (actor) {
      await this.audit.log(actor, {
        event: 'quotation.item_removed',
        auditableType: 'CustomerOrderItem',
        auditableId: id.toString(),
        oldValues,
        ctx,
      })
    }
  }

  private async recalculateOrderTotals(order: CustomerOrder) {
    const items = await CustomerOrderItem.query().where('order_id', order.id!)

    let subtotal = 0
    for (const item of items) {
      subtotal += Number.parseFloat(item.totalAmount)
    }

    const discountTotal = Number.parseFloat(order.discountTotal ?? '0') || 0
    const totalAmount = Math.max(subtotal - discountTotal, 0)

    order.subtotal = subtotal.toFixed(2)
    order.totalAmount = totalAmount.toFixed(2)
    await order.save()
  }
}
