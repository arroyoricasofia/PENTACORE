import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import CustomerOrder from '#models/customer_order'
import OrderStatusHistory from '#models/order_status_history'
import CustomerCoupon from '#models/customer_coupon'
import Coupon from '#models/coupon'
import Variation from '#models/variation'
import StocksService from '#services/stocks_service'
import { CustomerOrderStatus, CouponType, SupplyType } from '@pentacore/models'
import { CustomerOrderIndexRequest, CustomerOrderCreateRequest } from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'

@inject()
export class CustomerOrdersService {
  constructor(protected stocks: StocksService) {}

  async index(request: CustomerOrderIndexRequest) {
    logger.info('Fetching customer orders with filters:', request)
    const query = CustomerOrder.query()
    const pageSize = 20
    const offset = (request.page - 1) * pageSize

    query
      .preload('statusHistory', (q) => q.orderBy('created_at', 'desc'))
      .preload('warehouse')
      .preload('customerCoupon')
      .preload('variations')
      .orderBy('created_at', 'desc')
      .offset(offset)
      .limit(pageSize)

    if (request.userId) {
      query.where('user_id', request.userId)
    }

    if (request.warehouseId) {
      query.where('warehouse_id', request.warehouseId)
    }

    if (request.from) {
      query.where('created_at', '>=', request.from)
    }

    if (request.to) {
      query.where('created_at', '<=', request.to)
    }

    if (request.status) {
      query.whereIn('id', (subquery) => {
        subquery
          .select('order_id')
          .from('order_status_histories as osh1')
          .where('osh1.status', request.status!)
          .whereRaw(
            'osh1.created_at = (SELECT MAX(created_at) FROM order_status_histories as osh2 WHERE osh2.order_id = osh1.order_id)'
          )
      })
    }

    try {
      const orders = await query
      logger.info('Customer orders fetched successfully')
      return orders
    } catch (error) {
      logger.error('Error fetching customer orders:', error)
      throw error
    }
  }

  async store(data: CustomerOrderCreateRequest, userId?: string) {
    logger.info('Creating customer order:', data)
    const trx = await db.transaction()

    try {
      // 1. Fetch variations to calculate prices reliably
      const variationIds = data.items.map((i: { variationId: number }) => i.variationId)
      const variations = await Variation.query({ client: trx }).whereIn('id', variationIds)

      let subtotal = 0
      const orderItemsData = data.items.map((item: { variationId: number; quantity: number }) => {
        const variation = variations.find((v) => v.id === item.variationId)
        if (!variation) throw new Error(`Variation ${item.variationId} not found`)

        const price = variation.price ?? 0
        const itemSubtotal = price * item.quantity

        subtotal += itemSubtotal

        return {
          variationId: item.variationId,
          quantity: item.quantity,
          unitPrice: price.toFixed(2),
          subtotal: itemSubtotal.toFixed(2),
          discountTotal: '0.00',
          totalAmount: itemSubtotal.toFixed(2),
          supply: SupplyType.GOOD,
          releasedQuantity: 0,
        }
      })

      // 2. Coupon logic — calculate discount based on coupon type
      let discountTotal = 0
      let couponCode: string | null = null
      if (data.customerCouponId) {
        const customerCoupon = await CustomerCoupon.query({ client: trx })
          .where('id', data.customerCouponId)
          .where('is_active', true)
          .first()

        if (customerCoupon) {
          const coupon = await Coupon.query({ client: trx })
            .where('id', customerCoupon.couponId)
            .preload('percentageCoupon')
            .preload('valueCoupon')
            .firstOrFail()

          couponCode = coupon.code

          // Validate minimum purchase amount
          const minPurchase = Number.parseFloat(coupon.minimumPurchaseAmount) || 0
          if (subtotal >= minPurchase) {
            if (coupon.couponType === CouponType.PERCENTAGE && coupon.percentageCoupon) {
              const percentage = Number.parseFloat(coupon.percentageCoupon.percentage) || 0
              discountTotal = subtotal * (percentage / 100)
            } else if (coupon.couponType === CouponType.VALUE && coupon.valueCoupon) {
              discountTotal = Number.parseFloat(coupon.valueCoupon.value) || 0
            }

            // Cap discount at maximumDiscount if set
            if (coupon.maximumDiscount) {
              const maxDiscount = Number.parseFloat(coupon.maximumDiscount)
              if (discountTotal > maxDiscount) {
                discountTotal = maxDiscount
              }
            }

            // Ensure discount does not exceed subtotal
            if (discountTotal > subtotal) {
              discountTotal = subtotal
            }
          } else {
            logger.warn('Subtotal does not meet minimum purchase amount for coupon', {
              subtotal,
              minPurchase,
              couponCode: coupon.code,
            })
          }

          // Deactivate the customer coupon and record the discount
          customerCoupon.useTransaction(trx)
          customerCoupon.isActive = false
          customerCoupon.discountAmount = discountTotal.toFixed(2)
          await customerCoupon.save()
        }
      }

      // 3. Create Order
      const totalAmount = subtotal - discountTotal // + shippingAmount if any
      const order = await CustomerOrder.create(
        {
          userId,
          warehouseId: data.warehouseId,
          shippingAddress: data.shippingAddress,
          billingAddress: data.billingAddress,
          customerEmail: data.customerEmail,
          customerPhone: data.customerPhone,
          shippingMethod: data.shippingMethod,
          subtotal: subtotal.toFixed(2),
          discountTotal: discountTotal.toFixed(2),
          totalAmount: totalAmount.toFixed(2),
          customerCouponId: data.customerCouponId,
          couponCode,
          shippingAmount: '0.00',
        },
        { client: trx }
      )

      if (data.customerCouponId) {
        await CustomerCoupon.query({ client: trx })
          .where('id', data.customerCouponId)
          .update({ orderId: order.id })
      }

      // 4. Create Items
      await order.useTransaction(trx).related('items').createMany(orderItemsData)

      // 5. Create Status History (PENDING)
      await OrderStatusHistory.create(
        {
          orderId: order.id,
          status: CustomerOrderStatus.PENDING,
        },
        { client: trx }
      )

      // 6. Reserve stock
      for (const item of orderItemsData) {
        await this.stocks.reserveStock(data.warehouseId, item.variationId, item.quantity, trx)
      }

      await trx.commit()
      logger.info('Customer order created successfully:', order.id)

      await order.load('statusHistory')
      return order
    } catch (error) {
      await trx.rollback()
      logger.error('Error creating customer order:', error)
      throw error
    }
  }
}
