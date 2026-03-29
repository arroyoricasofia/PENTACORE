import type { CreateCouponRequest, PageRequest } from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import Coupon from '#models/coupon'
import db from '@adonisjs/lucid/services/db'
import { CouponType } from '@pentacore/models'
import { DateTime } from 'luxon'

export class CouponsService {
  async getCoupons(request: PageRequest) {
    logger.info('fetching coupons', { request })

    const query = Coupon.query()
      .preload('percentageCoupon')
      .preload('valueCoupon')
      .orderBy('createdAt', 'desc')

    if (request.query) {
      query.whereILike('code', request.query).orWhereILike('name', request.query)
    }

    const coupons = await query.paginate(request.page, request.pageSize)

    logger.info('Coupons fetched successfully', { count: coupons.total })
    return coupons
  }

  async createCoupon(request: CreateCouponRequest) {
    logger.info('Creating coupon', { couponType: request.couponType, code: request.code })

    if (
      request.couponType === CouponType.VALUE &&
      (request.incrementRequired === null) !== (request.incrementValue === null)
    ) {
      throw new Error('incrementRequired and incrementValue must both be provided or both be null')
    }

    const existingCoupon = await Coupon.query().where('code', request.code).first()
    if (existingCoupon) {
      throw new Error('Coupon code already exists')
    }

    const trx = await db.transaction()

    try {
      const coupon = await Coupon.create(
        {
          couponType: request.couponType,
          code: request.code,
          name: request.name,
          validityStart: DateTime.fromJSDate(request.validityStart),
          validityEnd: DateTime.fromJSDate(request.validityEnd),
          minimumPurchaseAmount: request.minimumPurchaseAmount.toString(),
          maximumDiscount:
            request.maximumDiscount === null || request.maximumDiscount === undefined
              ? null
              : request.maximumDiscount.toString(),
        },
        { client: trx }
      )

      if (request.couponType === CouponType.VALUE) {
        await coupon.related('valueCoupon').create(
          {
            value: request.value.toString(),
            incrementRequired:
              request.incrementRequired === null || request.incrementRequired === undefined
                ? null
                : request.incrementRequired.toString(),
            incrementValue:
              request.incrementValue === null || request.incrementValue === undefined
                ? null
                : request.incrementValue.toString(),
          },
          { client: trx }
        )
      } else {
        await coupon.related('percentageCoupon').create(
          {
            percentage: request.percentage.toString(),
          },
          { client: trx }
        )
      }

      await coupon.load('valueCoupon')
      await coupon.load('percentageCoupon')

      await trx.commit()
      logger.info('Coupon created successfully', { couponId: coupon.id })
      return coupon
    } catch (error) {
      await trx.rollback()
      logger.error('Failed to create coupon', { error })
      throw error
    }
  }

  async deleteCoupon(id: number) {
    logger.info('Deleting coupon', { id })
    const coupon = await Coupon.findOrFail(id)
    await coupon.delete()
    logger.info('Coupon deleted successfully', { id })
  }

  async getCoupon(id: string) {
    logger.info('Retrieving coupon', { id })
    const coupon = await Coupon.query()
      .where('id', id)
      .preload('percentageCoupon')
      .preload('valueCoupon')
      .firstOrFail()
    return coupon
  }
}
