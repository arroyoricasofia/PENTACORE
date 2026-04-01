import { inject } from '@adonisjs/core'
import Coupon from '#models/coupon'
import CustomerCoupon from '#models/customer_coupon'
import { CouponType } from '@pentacore/models'
import { DateTime } from 'luxon'
import { CustomerCouponWithDetails } from '@pentacore/models/Dtos/customer-coupon/customer-coupon.dto.js'
import logger from '@adonisjs/core/services/logger'

@inject()
export class CustomerCouponsService {
  async getAvailableCoupons(userId: string): Promise<CustomerCouponWithDetails[]> {
    logger.info('Fetching available coupons for user %s', userId)
    const today = DateTime.now().toSQLDate()

    // DEBUG: Log all coupons to see what's in the DB
    const allCoupons = await Coupon.query().preload('percentageCoupon').preload('valueCoupon')
    logger.info('All coupons in DB:', {
      count: allCoupons.length,
      codes: allCoupons.map((c) => c.code),
    })
    allCoupons.forEach((c) => {
      logger.info(
        `Coupon ${c.code}: start=${c.validityStart.toISODate()}, end=${c.validityEnd.toISODate()}, today=${today}`
      )
    })

    // Query coupons where validityStart <= today AND validityEnd >= today
    // AND the user has not claimed it yet
    const coupons = await Coupon.query()
      .where('validity_start', '<=', today!)
      .where('validity_end', '>=', today!)
      .whereNotExists((query) => {
        query
          .from('customer_coupons')
          .whereColumn('customer_coupons.coupon_id', 'coupons.id')
          .where('customer_coupons.customer_id', userId)
      })
      .preload('percentageCoupon')
      .preload('valueCoupon')

    logger.info('Available coupons found after filtering:', {
      count: coupons.length,
      codes: coupons.map((c) => c.code),
    })

    return coupons.map((c) => this.mapToDto(c))
  }

  async getActiveCoupons(userId: string): Promise<CustomerCouponWithDetails[]> {
    logger.info('Fetching active coupons for user %s', userId)
    const today = DateTime.now().toSQLDate()

    const customerCoupons = await CustomerCoupon.query()
      .where('customerId', userId)
      .where('isActive', true)
      .whereHas('coupon', (query) => {
        query.where('validity_end', '>=', today!)
      })
      .preload('coupon', (q) => {
        q.preload('percentageCoupon').preload('valueCoupon')
      })

    return customerCoupons.filter((cc) => cc.coupon).map((cc) => this.mapToDto(cc.coupon))
  }

  async claimCoupon(userId: string, couponId: string) {
    logger.info('User %s claiming coupon %s', userId, couponId)

    const coupon = await Coupon.query().where('id', couponId).firstOrFail()

    const existing = await CustomerCoupon.query()
      .where('customerId', userId)
      .where('couponId', couponId)
      .first()

    if (existing) {
      throw new Error('Coupon already claimed')
    }

    const customerCoupon = await CustomerCoupon.create({
      customerId: userId,
      couponId: couponId,
      isActive: true,
      expiresAt: coupon.validityEnd,
    })

    logger.info('Coupon %s claimed successfully by user %s', couponId, userId)
    return customerCoupon
  }

  private mapToDto(coupon: Coupon): CustomerCouponWithDetails {
    let discount = '0'
    let isPercentage = false

    if (!coupon) {
      return {
        id: '',
        code: 'UNKNOWN',
        couponType: CouponType.VALUE,
        discount: '0',
        minimumPurchaseAmount: '0',
        validityEnd: '',
        isPercentage: false,
      }
    }

    if (coupon.couponType === CouponType.PERCENTAGE && coupon.percentageCoupon) {
      const p = Number.parseFloat(coupon.percentageCoupon.percentage)
      // Percentage coupons store 0.1 for 10%
      discount = `${(p * 100).toFixed(0)}% OFF`
      isPercentage = true
    } else if (coupon.couponType === CouponType.VALUE && coupon.valueCoupon) {
      discount = `${Number.parseFloat(coupon.valueCoupon.value).toLocaleString()} OFF`
    }

    return {
      id: coupon.id,
      code: coupon.code,
      couponType: coupon.couponType,
      discount,
      minimumPurchaseAmount: coupon.minimumPurchaseAmount,
      validityEnd: coupon.validityEnd ? coupon.validityEnd.toFormat('LLL dd, yyyy') : '',
      isPercentage,
    }
  }
}
