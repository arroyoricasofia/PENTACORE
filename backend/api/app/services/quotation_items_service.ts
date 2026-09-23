import Variation from '#models/variation'
import CustomerProductDiscount from '#models/customer_product_discount'
import { CustomerOrderStatus, CustomerProductDiscountStatus } from '@pentacore/models'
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

  private resolveUnitPrice(
    variation: Variation,
    warehouseId?: string | null,
    customerDiscount?: CustomerProductDiscount | null
  ): number {
    // 1. Customer Product Discount (Approved or Pending Adjustment)
    if (
      customerDiscount &&
      (customerDiscount.status === CustomerProductDiscountStatus.APPROVED ||
        customerDiscount.status === CustomerProductDiscountStatus.PENDING_ADJUSTMENT) &&
      customerDiscount.price !== null &&
      customerDiscount.price !== undefined
    ) {
      return Number(customerDiscount.price)
    }

    // 2. Warehouse-specific or Default Warehouse Price
    if (variation.prices && variation.prices.length > 0) {
      if (warehouseId) {
        const match = variation.prices.find((p) => p.warehouseId === warehouseId)
        if (match && match.price !== null) {
          return Number(match.price)
        }
      }
      const defaultWhPrice =
        variation.prices.find((p) => p.warehouse?.isDefault) ?? variation.prices[0]
      if (defaultWhPrice && defaultWhPrice.price !== null) {
        return Number(defaultWhPrice.price)
      }
    }

    // 3. Fallback SRP / Base Price
    return Number(variation.srp ?? variation.price ?? 0)
  }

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

    const variation = await Variation.query()
      .where('id', request.variationId)
      .preload('prices', (pq) => {
        pq.preload('warehouse', (wq) => wq.select('id', 'name', 'is_default'))
      })
      .firstOrFail()

    const customerDiscount = order.userId
      ? await CustomerProductDiscount.query()
          .where('user_id', order.userId)
          .where('variation_id', request.variationId)
          .whereIn('status', [
            CustomerProductDiscountStatus.APPROVED,
            CustomerProductDiscountStatus.PENDING_ADJUSTMENT,
          ])
          .first()
      : null

    const standardPrice = this.resolveUnitPrice(variation, order.warehouseId, null)
    let baseUnitPrice: number
    let discountPerUnit = 0

    if (request.customPrice !== undefined && request.customPrice !== null) {
      baseUnitPrice = Number(request.customPrice)
      if (
        request.discountPrice !== undefined &&
        request.discountPrice !== null &&
        request.discountPrice > 0
      ) {
        discountPerUnit = Number(request.discountPrice)
      }
    } else if (
      customerDiscount &&
      (customerDiscount.status === CustomerProductDiscountStatus.APPROVED ||
        customerDiscount.status === CustomerProductDiscountStatus.PENDING_ADJUSTMENT) &&
      customerDiscount.price !== null &&
      customerDiscount.price !== undefined
    ) {
      const discountedPrice = Number(customerDiscount.price)
      baseUnitPrice = standardPrice
      discountPerUnit = Math.max(0, standardPrice - discountedPrice)
    } else {
      baseUnitPrice = standardPrice
      if (
        request.discountPrice !== undefined &&
        request.discountPrice !== null &&
        request.discountPrice > 0
      ) {
        discountPerUnit = Number(request.discountPrice)
      }
    }

    const itemSubtotal = baseUnitPrice * request.quantity
    const itemDiscountTotal = discountPerUnit * request.quantity
    const itemTotalAmount = Math.max(0, itemSubtotal - itemDiscountTotal)

    const item = await CustomerOrderItem.create({
      orderId: quotationId,
      variationId: request.variationId,
      quantity: request.quantity,
      unitPrice: baseUnitPrice.toFixed(2),
      subtotal: itemSubtotal.toFixed(2),
      discountTotal: itemDiscountTotal.toFixed(2),
      totalAmount: itemTotalAmount.toFixed(2),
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

    if (
      request.quantity !== undefined ||
      request.customPrice !== undefined ||
      request.discountPrice !== undefined
    ) {
      const quantity = request.quantity ?? item.quantity
      const unitPrice =
        request.customPrice !== undefined ? request.customPrice : Number.parseFloat(item.unitPrice)
      let discountPerUnit: number
      if (request.discountPrice !== undefined) {
        discountPerUnit = request.discountPrice
      } else {
        const prevQty = item.quantity || 1
        const prevDiscountTotal = Number.parseFloat(item.discountTotal || '0')
        discountPerUnit = prevQty > 0 ? prevDiscountTotal / prevQty : 0
      }

      const itemSubtotal = unitPrice * quantity
      const itemDiscountTotal = discountPerUnit * quantity
      const itemTotalAmount = Math.max(0, itemSubtotal - itemDiscountTotal)

      item.quantity = quantity
      item.unitPrice = unitPrice.toFixed(2)
      item.subtotal = itemSubtotal.toFixed(2)
      item.discountTotal = itemDiscountTotal.toFixed(2)
      item.totalAmount = itemTotalAmount.toFixed(2)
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

    let grossSubtotal = 0
    let totalDiscount = 0
    for (const item of items) {
      grossSubtotal += Number.parseFloat(item.subtotal)
      totalDiscount += Number.parseFloat(item.discountTotal)
    }

    const taxableAmount = grossSubtotal - totalDiscount
    const includeVat = Number.parseFloat(order.vatAmount || '0') > 0
    const vatAmount = includeVat ? Number((taxableAmount * 0.12).toFixed(2)) : 0
    const shippingAmount = Number.parseFloat(order.shippingAmount || '0')
    const totalAmount = Math.max(taxableAmount + vatAmount + shippingAmount, 0)

    order.subtotal = grossSubtotal.toFixed(2)
    order.discountTotal = totalDiscount.toFixed(2)
    order.vatAmount = vatAmount.toFixed(2)
    order.totalAmount = totalAmount.toFixed(2)
    await order.save()
  }
}
