import type { CreateCouponRequest, PageRequest } from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import Coupon from '#models/coupon'
import db from '@adonisjs/lucid/services/db'
import { CouponType } from '@pentacore/models'
import { DateTime } from 'luxon'
import AuditService from '#services/audit_service'
import type User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'

@inject()
export class CouponsService {
  constructor(protected audit: AuditService) {}
  async getCoupons(request: PageRequest) {
    logger.info('fetching coupons', { request })

    const query = Coupon.query()
      .preload('percentageCoupon')
      .preload('valueCoupon')
      .preload('products')
      .preload('categories')
      .orderBy('createdAt', 'desc')

    if (request.query) {
      query.whereILike('code', request.query).orWhereILike('name', request.query)
    }

    const coupons = await query.paginate(request.page, request.pageSize)

    logger.info('Coupons fetched successfully', { count: coupons.total })
    return coupons
  }

  async createCoupon(request: CreateCouponRequest, actor?: User, ctx?: HttpContext) {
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
          status: request.status,
          redemptionPerUser: request.redemptionPerUser,
          totalRedemptionsAllowed: request.totalRedemptionsAllowed,
          totalRedemptionsLimit: request.totalRedemptionsAllowed
            ? (request.totalRedemptionsLimit ?? null)
            : null,
        },
        { client: trx }
      )

      if (request.productIds && request.productIds.length > 0) {
        await coupon.related('products').attach(request.productIds, trx)
      }

      if (request.categoryIds && request.categoryIds.length > 0) {
        await coupon.related('categories').attach(request.categoryIds, trx)
      }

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

      if (actor) {
        await this.audit.log(actor, {
          event: 'marketing.coupon_created',
          auditableType: 'Coupon',
          auditableId: coupon.id,
          newValues: coupon.toJSON(),
          ctx,
        })
      }

      return coupon
    } catch (error) {
      await trx.rollback()
      logger.error('Failed to create coupon', { error })
      throw error
    }
  }

  async deleteCoupon(id: string, actor?: User, ctx?: HttpContext) {
    logger.info('Deleting coupon', { id })
    const coupon = await Coupon.findOrFail(id)
    const oldValues = coupon.toJSON()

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

      if (actor) {
        await this.audit.log(actor, {
          event: 'marketing.coupon_deleted',
          auditableType: 'Coupon',
          auditableId: coupon.id,
          oldValues,
          ctx,
        })
      }
    } catch (error: unknown) {
      await trx.rollback()
      logger.error('Failed to delete coupon', { id, error })
      const message = error instanceof Error ? error.message : 'Unknown error'
      throw new Error(`Failed to delete coupon: ${message}`)
    }
  }

  async getCoupon(id: string) {
    logger.info('Retrieving coupon', { id })
    return await Coupon.query()
      .where('id', id)
      .preload('percentageCoupon')
      .preload('valueCoupon')
      .preload('products')
      .preload('categories')
      .firstOrFail()
  }
}
