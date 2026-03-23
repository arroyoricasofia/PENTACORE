import logger from '@adonisjs/core/services/logger'
import Coupon from '#models/coupon'
import { CouponType } from '@pentacore/models/enums/coupon_type.js'
import { type UpdateValueCouponRequest } from '@pentacore/validators'
import { DateTime } from 'luxon'
import { type ModelAttributes } from '@adonisjs/lucid/types/model'
import db from '@adonisjs/lucid/services/db'
import type ValueCoupon from '#models/value_coupon'

export class ValueCouponsService {
  async getCoupon(couponId: string) {
    logger.info('Retrieving value coupon with ID: %s', couponId)

    const coupon = await Coupon.query()
      .where('id', couponId)
      .andWhere('couponType', CouponType.VALUE)
      .preload('valueCoupons')
      .firstOrFail()
    logger.info('Retrieved value coupon with ID: %s', couponId)

    return coupon
  }

  async updateCoupon(couponId: string, request: UpdateValueCouponRequest) {
    logger.info('Updating value coupon with ID: %s', couponId)

    const coupon = await this.getCoupon(couponId)

    if (request.incrementRequired !== undefined || request.incrementValue !== undefined) {
      const reqIncrementReq =
        request.incrementRequired !== undefined
          ? request.incrementRequired
          : (coupon.valueCoupons?.[0]?.incrementRequired ?? null)
      const reqIncrementVal =
        request.incrementValue !== undefined
          ? request.incrementValue
          : (coupon.valueCoupons?.[0]?.incrementValue ?? null)

      if ((reqIncrementReq === null) !== (reqIncrementVal === null)) {
        throw new Error(
          'incrementRequired and incrementValue must both be provided or both be null'
        )
      }
    }

    await db.transaction(async (trx) => {
      const baseUpdates: Partial<ModelAttributes<Coupon>> = {}
      if (request.validityStart !== undefined)
        baseUpdates.validityStart = DateTime.fromJSDate(request.validityStart)
      if (request.validityEnd !== undefined)
        baseUpdates.validityEnd = DateTime.fromJSDate(request.validityEnd)
      if (request.minimumPurchaseAmount !== undefined)
        baseUpdates.minimumPurchaseAmount = request.minimumPurchaseAmount.toString()
      if (request.maximumDiscount !== undefined) {
        baseUpdates.maximumDiscount =
          request.maximumDiscount === null ? null : request.maximumDiscount.toString()
      }
      if (request.name !== undefined) baseUpdates.name = request.name

      if (Object.keys(baseUpdates).length > 0) {
        coupon.useTransaction(trx)
        coupon.merge(baseUpdates)
        await coupon.save()
      }

      const valueUpdates: Partial<ModelAttributes<ValueCoupon>> = {}
      if (request.value !== undefined) valueUpdates.value = request.value.toString()
      if (request.incrementRequired !== undefined) {
        valueUpdates.incrementRequired =
          request.incrementRequired === null ? null : request.incrementRequired.toString()
      }
      if (request.incrementValue !== undefined) {
        valueUpdates.incrementValue =
          request.incrementValue === null ? null : request.incrementValue.toString()
      }

      const valueCoupon = coupon.valueCoupons?.[0]
      if (Object.keys(valueUpdates).length > 0 && valueCoupon) {
        valueCoupon.useTransaction(trx)
        valueCoupon.merge(valueUpdates)
        await valueCoupon.save()
      }
    })

    await coupon.load('valueCoupons')
    logger.info('Successfully updated value coupon with ID: %s', couponId)

    return coupon
  }
}
