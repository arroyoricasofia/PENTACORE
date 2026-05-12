import type CustomerOrder from '#models/customer_order'
import type RefundRequest from '#models/refund_request'
import Coupon from '#models/coupon'
import CustomerCoupon from '#models/customer_coupon'
import logger from '@adonisjs/core/services/logger'

const paymentLogger = logger.use('payments')

export default class CouponUsageTrackerListener {
  async onOrderApproved(order: CustomerOrder) {
    if (!order.customerCouponId) return

    paymentLogger.info(
      { orderId: order.id, customerCouponId: order.customerCouponId },
      'Tracking coupon usage on order payment approval'
    )

    try {
      const customerCoupon = await CustomerCoupon.findOrFail(order.customerCouponId)
      const baseCouponId = customerCoupon.couponId

      const discountAmount = Number(order.discountTotal ?? 0)
      const revenueAmount = Number(order.totalAmount ?? 0)

      await Coupon.query().where('id', baseCouponId).increment('total_redemptions', 1)

      if (discountAmount > 0) {
        await Coupon.query().where('id', baseCouponId).increment('total_savings', discountAmount)
      }

      if (revenueAmount > 0) {
        await Coupon.query().where('id', baseCouponId).increment('revenue_generated', revenueAmount)
      }
    } catch (err) {
      paymentLogger.error(
        { err, orderId: order.id },
        'Failed to track order payment approval coupon usage'
      )
    }
  }

  async onRefundConfirmed(refundRequest: RefundRequest) {
    paymentLogger.info(
      { refundId: refundRequest.id, orderId: refundRequest.orderId },
      'Tracking coupon usage deduction on refund confirmation'
    )

    try {
      await refundRequest.load('order')
      const order = refundRequest.order
      if (!order || !order.customerCouponId) return

      const customerCoupon = await CustomerCoupon.findOrFail(order.customerCouponId)
      const baseCouponId = customerCoupon.couponId

      // Pro-rata based on refund amount versus order total?
      // Since we just do full refunds based on instructions:
      const discountAmount = Number(order.discountTotal ?? 0)
      const revenueAmount = Number(order.totalAmount ?? 0)

      await Coupon.query().where('id', baseCouponId).decrement('total_redemptions', 1)

      if (discountAmount > 0) {
        await Coupon.query().where('id', baseCouponId).decrement('total_savings', discountAmount)
      }

      if (revenueAmount > 0) {
        await Coupon.query().where('id', baseCouponId).decrement('revenue_generated', revenueAmount)
      }
    } catch (err) {
      paymentLogger.error(
        { err, refundId: refundRequest.id },
        'Failed to track refund confirmed coupon usage'
      )
    }
  }
}
