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

  async deleteCoupon(id: string) {
    logger.info('Deleting coupon', { id })
    const coupon = await Coupon.findOrFail(id)

    const trx = await db.transaction()

    try {
      // Delete from related tables that don't have CASCADE
      await trx.from('customer_coupons').where('coupon_id', id).delete()
      await trx.from('product_coupons').where('coupon_id', id).delete()
      await trx.from('category_coupons').where('coupon_id', id).delete()
      await trx.from('value_coupons').where('coupon_id', id).delete()
      await trx.from('percentage_coupons').where('coupon_id', id).delete()

      // event_coupons usually has CASCADE but we can be explicit if needed
      // based on the migration check earlier, it has CASCADE

      await coupon.useTransaction(trx).delete()

      await trx.commit()
      logger.info('Coupon and related records deleted successfully', { id })
    } catch (error) {
      await trx.rollback()
      logger.error('Failed to delete coupon', { id, error })
      throw new Error(`Failed to delete coupon: ${error.message || 'Unknown error'}`)
    }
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
