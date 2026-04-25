import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import logger from '@adonisjs/core/services/logger'
import CustomerOrder from '#models/customer_order'
import CustomerOrderItem from '#models/customer_order_item'
import OrderStatusHistory from '#models/order_status_history'
import CustomerCoupon from '#models/customer_coupon'
import Coupon from '#models/coupon'
import Variation from '#models/variation'
import PaymentApproval from '#models/payment_approval'
import StocksService from '#services/stocks_service'
import User from '#models/user'
import Address from '#models/address'
import { toError } from '#helpers/to_error'
import {
  CustomerOrderStatus,
  CouponType,
  DeliveryMethod,
  PaymentApprovalStatus,
  PaymentApprovalType,
  SupplyType,
  UserType,
} from '@pentacore/models'
import { QuotationCreateRequest, QuotationUpdateRequest } from '@pentacore/validators'
import { DateTime } from 'luxon'
import AuditService from '#services/audit_service'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export class QuotationsService {
  constructor(
    protected stocks: StocksService,
    protected audit: AuditService
  ) {}

  async store(request: QuotationCreateRequest, actor?: User, ctx?: HttpContext) {
    let trx
    try {
      logger.info('QuotationsService store called', {
        customerId: request.customerId,
        itemsCount: request.items.length,
      })

      const userId = request.customerId
      trx = await db.transaction()

      const variationIds = request.items.map((i) => i.variationId)
      const variations = await Variation.query({ client: trx }).whereIn('id', variationIds)

      let subtotal = 0
      const orderItemsData = request.items.map((item) => {
        const variation = variations.find((v) => v.id === item.variationId)
        if (!variation) throw new Error(`Variation ${item.variationId} not found`)

        const price = item.customPrice ?? variation.price ?? 0
        const itemSubtotal = price * item.quantity

        subtotal += itemSubtotal

        return {
          variationId: item.variationId,
          quantity: item.quantity,
          unitPrice: price.toFixed(2),
          subtotal: itemSubtotal.toFixed(2),
          discountTotal: '0.00',
          totalAmount: itemSubtotal.toFixed(2),
          supply: item.supply,
          releasedQuantity: 0,
        }
      })

      // Coupon logic — dynamically mint a CustomerCoupon for the guest
      let discountTotal = 0
      let couponCode: string | null = null
      let customerCouponId: number | null = null

      if (request.couponId) {
        const coupon = await Coupon.query({ client: trx })
          .where('id', request.couponId)
          .preload('percentageCoupon')
          .preload('valueCoupon')
          .firstOrFail()

        couponCode = coupon.code

        const minPurchase = Number.parseFloat(coupon.minimumPurchaseAmount) || 0
        if (subtotal >= minPurchase) {
          if (coupon.couponType === CouponType.PERCENTAGE && coupon.percentageCoupon) {
            const percentage = Number.parseFloat(coupon.percentageCoupon.percentage) || 0
            discountTotal = subtotal * (percentage / 100)
          } else if (coupon.couponType === CouponType.VALUE && coupon.valueCoupon) {
            discountTotal = Number.parseFloat(coupon.valueCoupon.value) || 0
          }

          if (coupon.maximumDiscount) {
            const maxDiscount = Number.parseFloat(coupon.maximumDiscount)
            if (discountTotal > maxDiscount) {
              discountTotal = maxDiscount
            }
          }

          if (discountTotal > subtotal) {
            discountTotal = subtotal
          }
        } else {
          logger.warn('Subtotal does not meet minimum purchase for coupon', {
            subtotal,
            minPurchase,
            couponCode: coupon.code,
          })
        }

        // Mint a CustomerCoupon for the guest customer
        const customerCoupon = await CustomerCoupon.create(
          {
            customerId: userId,
            couponId: coupon.id,
            isActive: false,
            expiresAt: DateTime.now(),
            discountAmount: discountTotal.toFixed(2),
          },
          { client: trx }
        )

        customerCouponId = customerCoupon.id
      }

      // Create order
      const totalAmount = subtotal - discountTotal
      const order = await CustomerOrder.create(
        {
          userId: userId,
          warehouseId: request.warehouseId,
          shippingAddress: request.shippingAddress,
          billingAddress: request.billingAddress,
          customerEmail: request.customerEmail,
          customerPhone: request.customerPhone,
          shippingMethod: request.shippingMethod,
          subtotal: subtotal.toFixed(2),
          discountTotal: discountTotal.toFixed(2),
          totalAmount: totalAmount.toFixed(2),
          customerCouponId,
          couponCode,
          shippingAmount: '0.00',
        },
        { client: trx }
      )

      if (customerCouponId) {
        await CustomerCoupon.query({ client: trx })
          .where('id', customerCouponId)
          .update({ orderId: order.id })
      }

      // Create items
      await order.useTransaction(trx).related('items').createMany(orderItemsData)

      // Create status history — PENDING_PAYMENT (no stock reservation yet)
      await OrderStatusHistory.create(
        {
          orderId: order.id,
          status: CustomerOrderStatus.PENDING_PAYMENT,
        },
        { client: trx }
      )

      await PaymentApproval.create(
        {
          targetType: PaymentApprovalType.QUOTATION_PAYMENT,
          targetId: order.id,
          status: PaymentApprovalStatus.PENDING,
          requestedByUserId: request.customerId,
          metadata: { source: 'quotation', amount: Number(totalAmount.toFixed(2)) },
        },
        { client: trx }
      )

      // Cache guest-customer address
      const user = await User.query({ client: trx })
        .where('id', userId)
        .preload('customerProfile', (q) => q.preload('shippingAddress'))
        .first()

      if (
        user &&
        user.userType === UserType.GUEST_CUSTOMER &&
        request.addressLine &&
        request.cityMunicipality
      ) {
        let shouldUpdate = true
        if (user.customerProfile?.shippingAddress) {
          const addr = user.customerProfile.shippingAddress
          if (
            addr.addressLine === request.addressLine &&
            addr.barangay === (request.barangay || '') &&
            addr.cityMunicipality === request.cityMunicipality &&
            addr.province === request.province
          ) {
            shouldUpdate = false
          }
        }

        if (shouldUpdate && user.customerProfile) {
          const newAddress = await Address.create(
            {
              userId: user.id,
              addressLine: request.addressLine,
              barangay: request.barangay || '',
              cityMunicipality: request.cityMunicipality,
              province: request.province || '',
              countryId: 1, // Default PH mapping
              street: '',
              postalCode: '0000',
            },
            { client: trx }
          )

          user.customerProfile.defaultShippingAddressId = newAddress.id
          user.customerProfile.defaultBillingAddressId = newAddress.id
          await user.customerProfile.save()
        }

        // Sync guest-customer socials
        if (request.socials && request.socials.length > 0) {
          await user.useTransaction(trx).related('customerSocials').query().delete()
          await user.related('customerSocials').createMany(request.socials)
        }
      }

      await trx.commit()
      logger.info('Quotation created successfully', { orderId: order.id })

      await order.refresh()
      await order.load('statusHistory')
      await order.load('items')

      if (actor) {
        await this.audit.log(actor, {
          event: 'quotation.created',
          auditableType: 'CustomerOrder',
          auditableId: order.id,
          newValues: order.toJSON(),
          ctx,
        })
      }

      return order
    } catch (error: unknown) {
      const parsedError = toError(error)

      if (typeof trx !== 'undefined') await trx.rollback()
      logger.error('Error in QuotationsService.store', {
        message: parsedError.message,
        stack: parsedError.stack,
        request,
      })
      throw error
    }
  }

  async update(id: string, request: QuotationUpdateRequest, actor?: User, ctx?: HttpContext) {
    logger.info('QuotationsService update called', { id })

    const order = await CustomerOrder.query()
      .where('id', id)
      .preload('statusHistory', (q) => q.orderBy('created_at', 'desc'))
      .firstOrFail()

    const oldValues = order.toJSON()

    const currentStatus = order.status
    if (currentStatus !== CustomerOrderStatus.PENDING_PAYMENT) {
      throw new Error(
        `Cannot update quotation ${id}: status is ${currentStatus}, expected ${CustomerOrderStatus.PENDING_PAYMENT}`
      )
    }

    if (request.shippingAddress !== undefined) order.shippingAddress = request.shippingAddress
    if (request.billingAddress !== undefined) order.billingAddress = request.billingAddress
    if (request.customerEmail !== undefined) order.customerEmail = request.customerEmail
    if (request.customerPhone !== undefined) order.customerPhone = request.customerPhone
    if (request.shippingMethod !== undefined) order.shippingMethod = request.shippingMethod

    await order.save()
    logger.info('Quotation updated successfully', { orderId: order.id })

    if (actor) {
      await this.audit.log(actor, {
        event: 'quotation.updated',
        auditableType: 'CustomerOrder',
        auditableId: order.id,
        oldValues,
        newValues: order.toJSON(),
        ctx,
      })
    }

    return order
  }

  async destroy(id: string, actor?: User, ctx?: HttpContext) {
    logger.info('QuotationsService destroy called', { id })

    const order = await CustomerOrder.query()
      .where('id', id)
      .preload('statusHistory', (q) => q.orderBy('created_at', 'desc'))
      .firstOrFail()

    const oldValues = order.toJSON()

    const currentStatus = order.status
    if (currentStatus !== CustomerOrderStatus.PENDING_PAYMENT) {
      throw new Error(
        `Cannot delete quotation ${id}: status is ${currentStatus}, expected ${CustomerOrderStatus.PENDING_PAYMENT}`
      )
    }

    // Clean up minted coupon if any
    if (order.customerCouponId) {
      await CustomerCoupon.query().where('id', order.customerCouponId).delete()
    }

    await CustomerOrderItem.query().where('order_id', id).delete()
    await OrderStatusHistory.query().where('order_id', id).delete()
    await order.delete()

    logger.info('Quotation deleted successfully', { orderId: id })

    if (actor) {
      await this.audit.log(actor, {
        event: 'quotation.deleted',
        auditableType: 'CustomerOrder',
        auditableId: order.id,
        oldValues,
        ctx,
      })
    }
  }

  async confirm(id: string, actor?: User, ctx?: HttpContext) {
    logger.info('QuotationsService confirm called', { id })
    const trx = await db.transaction()

    const order = await CustomerOrder.query({ client: trx })
      .where('id', id)
      .preload('statusHistory', (q) => q.orderBy('created_at', 'desc'))
      .preload('items')
      .firstOrFail()

    const oldValues = order.toJSON()

    const currentStatus = order.status
    const canConfirmFromPendingState =
      currentStatus === CustomerOrderStatus.PENDING_PAYMENT ||
      currentStatus === CustomerOrderStatus.PENDING

    if (!canConfirmFromPendingState) {
      await trx.rollback()
      throw new Error(
        `Cannot confirm quotation ${id}: status is ${currentStatus}, expected ${CustomerOrderStatus.PENDING_PAYMENT} or ${CustomerOrderStatus.PENDING}`
      )
    }

    if (!order.isPaymentApproved) {
      await trx.rollback()
      throw new Error(`Cannot confirm quotation ${id}: payment is still pending approval`)
    }

    // Determine confirmation status based on delivery method
    const confirmStatus =
      order.shippingMethod === DeliveryMethod.DELIVERY
        ? CustomerOrderStatus.FOR_DELIVERY
        : CustomerOrderStatus.FOR_PICKUP

    await OrderStatusHistory.create(
      {
        orderId: order.id,
        status: confirmStatus,
      },
      { client: trx }
    )

    // Reserve stock for each item
    for (const item of order.items) {
      if (item.supply === SupplyType.GOOD) {
        await this.stocks.reserveStock(order.warehouseId!, item.variationId!, item.quantity, trx)
      }
    }

    await trx.commit()
    logger.info('Quotation confirmed successfully', { orderId: order.id, status: confirmStatus })

    await order.load('statusHistory')

    if (actor) {
      await this.audit.log(actor, {
        event: 'quotation.confirmed',
        auditableType: 'CustomerOrder',
        auditableId: order.id,
        oldValues,
        newValues: order.toJSON(),
        ctx,
      })
    }

    return order
  }
}
