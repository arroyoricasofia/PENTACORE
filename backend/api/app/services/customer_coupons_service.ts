import { inject } from '@adonisjs/core'
import Coupon from '#models/coupon'
import CustomerCoupon from '#models/customer_coupon'
import { CouponType, Category, Product, CustomerCouponWithDetails } from '@pentacore/models'
import { DateTime } from 'luxon'
import logger from '@adonisjs/core/services/logger'

@inject()
export class CustomerCouponsService {
  async getAvailableCoupons(userId: string): Promise<CustomerCouponWithDetails[]> {
    logger.info('Fetching available coupons for user %s', userId)
    const today = DateTime.now().toSQLDate()

    // Query coupons where:
    //  - status = 'ACTIVE'
    //  - is_private = false (private coupons must be given by admins only)
    //  - validity window covers today, OR no validity window is set (open-ended)
    //  - the user has not already claimed it
    //  - global redemption cap not reached
    const coupons = await Coupon.query()
      .where('status', 'ACTIVE')
      .where('is_private', false)
      .where((dateQuery) => {
        dateQuery
          .where((dq) => dq.whereNull('validity_start').orWhere('validity_start', '<=', today!))
          .where((dq) => dq.whereNull('validity_end').orWhere('validity_end', '>=', today!))
      })
      .whereNotExists((query) => {
        query
          .from('customer_coupons')
          .whereColumn('customer_coupons.coupon_id', 'coupons.id')
          .where('customer_coupons.customer_id', userId)
      })
      .where((query) => {
        // Include coupons with no global cap, OR those that haven't reached their cap yet
        query.where('total_redemptions_allowed', false).orWhere((sub) => {
          sub
            .where('total_redemptions_allowed', true)
            .whereRaw(
              '(SELECT COUNT(*) FROM customer_coupons WHERE customer_coupons.coupon_id = coupons.id) < coupons.total_redemptions_limit'
            )
        })
      })
      .preload('percentageCoupon')
      .preload('valueCoupon')
      .preload('categories')
      .preload('products')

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
      .where((q) => {
        // Include coupons with no expiry, or those not yet expired
        q.whereNull('expires_at').orWhere('expires_at', '>=', today!)
      })
      .whereHas('coupon', (couponQ) => {
        couponQ.where('status', 'ACTIVE').where((dateQuery) => {
          dateQuery
            .where((dq) => dq.whereNull('validity_start').orWhere('validity_start', '<=', today!))
            .where((dq) => dq.whereNull('validity_end').orWhere('validity_end', '>=', today!))
        })
      })
      .preload('coupon', (q) => {
        q.preload('percentageCoupon')
          .preload('valueCoupon')
          .preload('categories')
          .preload('products')
      })

    return customerCoupons.filter((cc) => cc.coupon).map((cc) => this.mapToDto(cc.coupon!, cc.id))
  }

  async claimCoupon(
    userId: string,
    couponId: string,
    isCodeClaim: boolean = false
  ): Promise<CustomerCouponWithDetails> {
    logger.info('User %s claiming coupon %s (isCodeClaim: %s)', userId, couponId, isCodeClaim)
    const today = DateTime.now().toSQLDate()

    const coupon = await Coupon.query()
      .where('id', couponId)
      .preload('percentageCoupon')
      .preload('valueCoupon')
      .preload('categories')
      .preload('products')
      .firstOrFail()

    if (coupon.status !== 'ACTIVE') {
      throw new Error('This coupon is currently inactive.')
    }

    if (coupon.validityStart && coupon.validityStart.toSQLDate()! > today!) {
      throw new Error('This coupon is not yet valid for claiming.')
    }

    if (coupon.validityEnd && coupon.validityEnd.toSQLDate()! < today!) {
      throw new Error('This coupon has expired.')
    }

    // Direct 1-click claiming without entering code is only allowed for public coupons
    if (coupon.isPrivate && !isCodeClaim) {
      throw Object.assign(new Error('This coupon is not available for public 1-click claiming.'), {
        status: 403,
      })
    }

    const existing = await CustomerCoupon.query()
      .where('customerId', userId)
      .where('couponId', couponId)
      .first()

    if (existing) {
      throw new Error('You have already claimed this coupon.')
    }

    // Enforce global redemption limit if set
    if (coupon.totalRedemptionsAllowed && coupon.totalRedemptionsLimit !== null) {
      const currentClaims = await CustomerCoupon.query()
        .where('couponId', couponId)
        .count('* as total')
      const total = Number(currentClaims[0].$extras.total)

      if (total >= coupon.totalRedemptionsLimit) {
        logger.warn(
          'Coupon %s has reached its redemption limit (%d)',
          coupon.code,
          coupon.totalRedemptionsLimit
        )
        throw new Error('This coupon has reached its maximum redemption limit.')
      }
    }

    const customerCoupon = await CustomerCoupon.create({
      customerId: userId,
      couponId: couponId,
      isActive: true,
      expiresAt: coupon.validityEnd ?? null,
    })

    logger.info('Coupon %s claimed successfully by user %s', couponId, userId)
    return this.mapToDto(coupon, customerCoupon.id)
  }

  async claimCouponByCode(userId: string, code: string): Promise<CustomerCouponWithDetails> {
    logger.info('User %s claiming coupon by code %s', userId, code)
    const trimmedCode = code.trim()
    const coupon = await Coupon.query()
      .whereRaw('LOWER(code) = ?', [trimmedCode.toLowerCase()])
      .first()

    if (!coupon) {
      throw Object.assign(new Error(`Coupon code "${trimmedCode}" not found.`), { status: 404 })
    }

    return await this.claimCoupon(userId, coupon.id, true)
  }

  private mapToDto(coupon: Coupon, customerCouponId: number = 0): CustomerCouponWithDetails {
    let discount = '0'
    let rawDiscountValue = '0'
    let isPercentage = false

    if (!coupon) {
      return {
        id: '',
        customerCouponId: 0,
        code: 'UNKNOWN',
        couponType: CouponType.VALUE,
        discount: '0',
        rawDiscountValue: '0',
        minimumPurchaseAmount: '0',
        validityEnd: '',
        isPercentage: false,
        maximumDiscount: null,
      }
    }

    if (coupon.couponType === CouponType.PERCENTAGE && coupon.percentageCoupon) {
      const rawPct = Number.parseFloat(coupon.percentageCoupon.percentage) || 0
      const pct = rawPct > 0 && rawPct <= 1 ? rawPct * 100 : rawPct
      rawDiscountValue = pct.toString()
      const formattedPct = pct % 1 === 0 ? pct.toFixed(0) : pct.toFixed(2)
      discount = `${formattedPct}% OFF`
      isPercentage = true
    } else if (coupon.couponType === CouponType.VALUE && coupon.valueCoupon) {
      const val = Number.parseFloat(coupon.valueCoupon.value) || 0
      rawDiscountValue = coupon.valueCoupon.value
      discount = `₱ ${val.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} OFF`
    }

    return {
      id: coupon.id,
      customerCouponId,
      code: coupon.code,
      couponType: coupon.couponType,
      discount,
      rawDiscountValue,
      minimumPurchaseAmount: coupon.minimumPurchaseAmount,
      validityEnd: coupon.validityEnd ? coupon.validityEnd.toFormat('LLL dd, yyyy') : 'No expiry',
      isPercentage,
      maximumDiscount: coupon.maximumDiscount,
      categories: coupon.categories?.map((c) => c.serialize() as Category),
      products: coupon.products?.map((p) => p.serialize() as Product),
    }
  }
}
