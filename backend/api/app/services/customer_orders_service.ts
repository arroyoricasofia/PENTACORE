import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import CustomerOrder from '#models/customer_order'
import OrderStatusHistory from '#models/order_status_history'
import CustomerCoupon from '#models/customer_coupon'
import Coupon from '#models/coupon'
import Variation from '#models/variation'
import StocksService from '#services/stocks_service'
import { CustomerOrderStatus, CouponType, SupplyType } from '@pentacore/models'
import {
  CustomerOrderIndexRequest,
  CustomerOrderCreateRequest,
  CustomerOrderUpdateRequest,
} from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import User from '#models/user'

@inject()
export class CustomerOrdersService {
  constructor(protected stocks: StocksService) {}

  async index(request: CustomerOrderIndexRequest) {
    logger.info({ request }, 'Fetching customer orders with filters')
    const query = CustomerOrder.query()
    const pageSize = 20
    query
      .preload('statusHistory', (q) => q.orderBy('created_at', 'desc'))
      .preload('warehouse')
      .preload('customerCoupon')
      .preload('variations')
      .preload('customer')
      .orderBy('created_at', 'desc')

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

    if (request.search) {
      const search = `%${request.search.toLowerCase()}%`
      query.where((q) => {
        q.whereRaw('id::text ILIKE ?', [search]).orWhereIn('user_id', (subQuery) => {
          subQuery
            .select('id')
            .from('users')
            .whereILike('first_name', search)
            .orWhereILike('last_name', search)
        })
      })
    }

    logger.info({ request }, 'Fetching customer orders with filters')

    try {
      const orders = await query.paginate(request.page, pageSize)
      logger.info(
        { count: orders.length, meta: orders.getMeta() },
        'Customer orders fetched successfully'
      )
      return orders
    } catch (error) {
      logger.error({ error }, 'Error fetching customer orders')
      throw error
    }
  }

  async store(data: CustomerOrderCreateRequest, userId?: string) {
    logger.info({ data, userId }, 'Creating customer order')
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
      let customerEmail = data.customerEmail
      let customerPhone = data.customerPhone

      if (userId && (!customerEmail || !customerPhone)) {
        const user = await User.query({ client: trx }).where('id', userId).first()
        if (user) {
          customerEmail = customerEmail || user.email
          customerPhone = customerPhone || user.contactNo || undefined
        }
      }

      const totalAmount = subtotal - discountTotal // + shippingAmount if any
      const order = await CustomerOrder.create(
        {
          userId,
          warehouseId: data.warehouseId,
          shippingAddress: data.shippingAddress,
          billingAddress: data.billingAddress,
          customerEmail,
          customerPhone,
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
        await this.stocks.reserveStock(
          data.warehouseId,
          item.variationId,
          item.quantity,
          trx,
          SupplyType.GOOD
        )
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

  async show(orderId: string, userId?: string) {
    logger.info({ orderId, userId }, 'Fetching customer order details')
    try {
      const query = CustomerOrder.query()
        .where('id', orderId)
        .preload('statusHistory', (q) => q.orderBy('created_at', 'desc'))
        .preload('warehouse')
        .preload('customerCoupon')
        .preload('customer')
        .preload('items', (itemsQuery) => {
          itemsQuery.preload('variation', (variationQuery) => {
            variationQuery.preload('product')
          })
        })

      if (userId) {
        query.where('user_id', userId)
      }

      const order = await query.firstOrFail()

      logger.info('Customer order details fetched successfully')
      return order
    } catch (error) {
      logger.error('Error fetching customer order details:', error)
      throw error
    }
  }
  async update(orderId: string, data: CustomerOrderUpdateRequest, role: 'customer' | 'employee') {
    logger.info('Updating customer order %s as %s', orderId, role)
    const trx = await db.transaction()

    try {
      const order = await CustomerOrder.query({ client: trx })
        .where('id', orderId)
        .preload('items')
        .preload('statusHistory')
        .firstOrFail()

      if (role === 'employee') {
        const unauthorizedFields = [
          'warehouseId',
          'shippingAddress',
          'billingAddress',
          'customerEmail',
          'customerPhone',
          'shippingMethod',
          'customerCouponId',
          'items',
        ]
        for (const field of unauthorizedFields) {
          if ((data as any)[field] !== undefined) {
            throw new Error(
              `Employees are only authorized to update the order status. Field '${field}' is not allowed.`
            )
          }
        }

        if (data.status) {
          logger.info('Employee updating order status to %s', data.status)
          await OrderStatusHistory.create(
            { orderId: order.id, status: data.status },
            { client: trx }
          )

          if (data.status === CustomerOrderStatus.CANCELLED) {
            logger.info('Order cancelled, unreserving stock')
            for (const item of order.items) {
              await this.stocks.unreserveStock(
                order.warehouseId!,
                item.variationId!,
                item.quantity!,
                trx,
                { allowPartial: true }
              )
            }
          }
        }
      } else if (role === 'customer') {
        if (data.status !== undefined) {
          if (
            data.status === CustomerOrderStatus.COMPLETED &&
            order.status === CustomerOrderStatus.DELIVERED
          ) {
            logger.info('Customer confirming receipt, updating order status to COMPLETED')
            await OrderStatusHistory.create(
              { orderId: order.id, status: CustomerOrderStatus.COMPLETED },
              { client: trx }
            )
          } else {
            throw new Error('Customers are not authorized to update the order status directly.')
          }
        }

        const otherFields = Object.keys(data).filter(
          (k) => k !== 'status' && (data as any)[k] !== undefined
        )
        if (
          otherFields.length > 0 &&
          order.status !== CustomerOrderStatus.PENDING &&
          order.status !== null
        ) {
          throw new Error('Customers can only update orders in PENDING status')
        }

        // Update basic info
        if (data.shippingAddress) order.shippingAddress = data.shippingAddress
        if (data.billingAddress) order.billingAddress = data.billingAddress
        if (data.customerEmail) order.customerEmail = data.customerEmail
        if (data.customerPhone) order.customerPhone = data.customerPhone
        if (data.shippingMethod) order.shippingMethod = data.shippingMethod
        if (data.warehouseId) order.warehouseId = data.warehouseId

        // Handle items update
        if (data.items) {
          logger.info('Customer updating order items')
          // 1. Unreserve all existing items
          for (const item of order.items) {
            await this.stocks.unreserveStock(
              order.warehouseId!,
              item.variationId!,
              item.quantity!,
              trx,
              { allowPartial: true }
            )
          }

          // 2. Clear existing items
          await order.related('items').query().delete()

          // 3. Add new items and reserve stock
          let totalAmount = 0
          for (const newItem of data.items) {
            const variation = await Variation.query({ client: trx })
              .where('id', newItem.variationId)
              .firstOrFail()

            const subtotal = variation.price * newItem.quantity
            totalAmount += subtotal

            await order.related('items').create(
              {
                variationId: newItem.variationId,
                quantity: newItem.quantity,
                unitPrice: variation.price.toString(),
                subtotal: subtotal.toString(),
                totalAmount: subtotal.toString(), // For now, assume no per-item discount without a coupon recalculation
              },
              { client: trx }
            )

            await this.stocks.reserveStock(
              order.warehouseId!,
              newItem.variationId,
              newItem.quantity,
              trx,
              SupplyType.GOOD
            )
          }

          order.totalAmount = totalAmount.toString()
        }

        await order.useTransaction(trx).save()
      }

      await trx.commit()
      logger.info('Customer order %s updated successfully', orderId)
      return order
    } catch (error) {
      await trx.rollback()
      logger.error('Error updating customer order %s', orderId, error)
      throw error
    }
  }

  async cancelRequest(orderId: string, userId: string) {
    logger.info('Customer requesting cancellation for order %s', orderId)
    const trx = await db.transaction()

    try {
      const order = await CustomerOrder.query({ client: trx })
        .where('id', orderId)
        .preload('statusHistory', (q) => q.orderBy('created_at', 'desc'))
        .firstOrFail()

      if (order.userId !== userId) {
        throw new Error('You are not authorized to cancel this order.')
      }

      if (order.status !== CustomerOrderStatus.PENDING) {
        throw new Error('Only orders with PENDING status can be cancelled.')
      }

      await OrderStatusHistory.create(
        { orderId: order.id, status: CustomerOrderStatus.CANCEL_REQUESTED },
        { client: trx }
      )

      await trx.commit()
      logger.info('Cancel request submitted for order %s', orderId)

      await order.load('statusHistory', (q) => q.orderBy('created_at', 'desc'))
      return order
    } catch (error) {
      await trx.rollback()
      logger.error('Error requesting cancellation for order %s', orderId, error)
      throw error
    }
  }

  async approveCancelRequest(orderId: string) {
    logger.info('Employee approving cancel request for order %s', orderId)
    const trx = await db.transaction()

    try {
      const order = await CustomerOrder.query({ client: trx })
        .where('id', orderId)
        .preload('statusHistory', (q) => q.orderBy('created_at', 'desc'))
        .preload('items')
        .firstOrFail()

      if (order.status !== CustomerOrderStatus.CANCEL_REQUESTED) {
        throw new Error(
          'Only orders with CANCEL_REQUESTED status can be approved for cancellation.'
        )
      }

      await OrderStatusHistory.create(
        { orderId: order.id, status: CustomerOrderStatus.CANCELLED },
        { client: trx }
      )

      for (const item of order.items) {
        await this.stocks.unreserveStock(
          order.warehouseId!,
          item.variationId!,
          item.quantity!,
          trx,
          { allowPartial: true }
        )
      }

      await trx.commit()
      logger.info('Cancel request approved for order %s', orderId)

      await order.load('statusHistory', (q) => q.orderBy('created_at', 'desc'))
      return order
    } catch (error) {
      await trx.rollback()
      logger.error('Error approving cancel request for order %s', orderId, error)
      throw error
    }
  }

  async confirmCancelRequest(orderId: string) {
    logger.info('Employee rejecting cancel request for order %s', orderId)
    const trx = await db.transaction()

    try {
      const order = await CustomerOrder.query({ client: trx })
        .where('id', orderId)
        .preload('statusHistory', (q) => q.orderBy('created_at', 'desc'))
        .firstOrFail()

      if (order.status !== CustomerOrderStatus.CANCEL_REQUESTED) {
        throw new Error('Only orders with CANCEL_REQUESTED status can be rejected.')
      }

      await OrderStatusHistory.create(
        { orderId: order.id, status: CustomerOrderStatus.PENDING },
        { client: trx }
      )

      await trx.commit()
      logger.info('Cancel request rejected, order %s restored to PENDING', orderId)

      await order.load('statusHistory', (q) => q.orderBy('created_at', 'desc'))
      return order
    } catch (error) {
      await trx.rollback()
      logger.error('Error rejecting cancel request for order %s', orderId, error)
      throw error
    }
  }
}
