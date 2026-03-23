import logger from '@adonisjs/core/services/logger'
import Coupon from '#models/coupon'
import { CouponType } from '@pentacore/models/enums/coupon_type.js'
import { type UpdatePercentageCouponRequest } from '@pentacore/validators'
import { DateTime } from 'luxon'
import { type ModelAttributes } from '@adonisjs/lucid/types/model'
import db from '@adonisjs/lucid/services/db'

export class PercentageCouponsService {
  async getCoupon(couponId: string) {
    logger.info('Retrieving percentage coupon with ID: %s', couponId)

    const coupon = await Coupon.query()
      .where('id', couponId)
      .andWhere('couponType', CouponType.PERCENTAGE)
      .preload('percentageCoupons')
      .firstOrFail()
    logger.info('Retrieved percentage coupon with ID: %s', couponId)

    return coupon
  }

  async updateCoupon(couponId: string, request: UpdatePercentageCouponRequest) {
    logger.info('Updating percentage coupon with ID: %s', couponId)

    const coupon = await this.getCoupon(couponId)

    await db.transaction(async (trx) => {
      const baseUpdates: Partial<ModelAttributes<Coupon>> = {}
      if (request.validityStart !== undefined)
        baseUpdates.validityStart = DateTime.fromJSDate(request.validityStart)
      if (request.validityEnd !== undefined)
        baseUpdates.validityEnd = DateTime.fromJSDate(request.validityEnd)
      if (request.minimumPurchaseAmount !== undefined)
        baseUpdates.minimumPurchaseAmount = request.minimumPurchaseAmount.toFixed(2)
      if (request.maximumDiscount !== undefined) {
        baseUpdates.maximumDiscount =
          request.maximumDiscount === null ? null : request.maximumDiscount.toFixed(2)
      }
      if (request.name !== undefined) baseUpdates.name = request.name

      if (Object.keys(baseUpdates).length > 0) {
        coupon.useTransaction(trx)
        coupon.merge(baseUpdates)
        await coupon.save()
      }

      const percentageCoupon = coupon.percentageCoupons?.[0]
      if (request.percentage !== undefined && percentageCoupon) {
        percentageCoupon.useTransaction(trx)
        percentageCoupon.merge({ percentage: request.percentage.toFixed(2) })
        await percentageCoupon.save()
      }
    })

    await coupon.load('percentageCoupons')
    logger.info('Successfully updated percentage coupon with ID: %s', couponId)

    return coupon
  }
}
