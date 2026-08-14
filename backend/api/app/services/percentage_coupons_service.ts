import logger from '@adonisjs/core/services/logger'
import Coupon from '#models/coupon'
import { CouponType } from '@pentacore/models'
import { type UpdatePercentageCouponRequest } from '@pentacore/validators'
import { DateTime } from 'luxon'
import { type ModelAttributes } from '@adonisjs/lucid/types/model'
import db from '@adonisjs/lucid/services/db'
import AuditService from '#services/audit_service'
import type User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'

@inject()
export class PercentageCouponsService {
  constructor(protected audit: AuditService) {}
  async getCoupon(couponId: string) {
    logger.info('Retrieving percentage coupon with ID: %s', couponId)

    const coupon = await Coupon.query()
      .where('id', couponId)
      .andWhere('couponType', CouponType.PERCENTAGE)
      .preload('percentageCoupon')
      .firstOrFail()
    logger.info('Retrieved percentage coupon with ID: %s', couponId)

    return coupon
  }

  async updateCoupon(
    couponId: string,
    request: UpdatePercentageCouponRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('Updating percentage coupon with ID: %s', couponId)

    const coupon = await this.getCoupon(couponId)
    const oldValues = coupon.toJSON()

    await db.transaction(async (trx) => {
      const baseUpdates: Partial<ModelAttributes<Coupon>> = {}
      if (request.status !== undefined) baseUpdates.status = request.status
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
      if (request.redemptionPerUser !== undefined)
        baseUpdates.redemptionPerUser = request.redemptionPerUser
      if (request.totalRedemptionsAllowed !== undefined) {
        baseUpdates.totalRedemptionsAllowed = request.totalRedemptionsAllowed
        // Clear the limit when the flag is turned off
        if (!request.totalRedemptionsAllowed) {
          baseUpdates.totalRedemptionsLimit = null
        }
      }
      if (request.totalRedemptionsLimit !== undefined)
        baseUpdates.totalRedemptionsLimit = request.totalRedemptionsLimit ?? null

      if (Object.keys(baseUpdates).length > 0) {
        coupon.useTransaction(trx)
        coupon.merge(baseUpdates)
        await coupon.save()
      }

      if (request.productIds !== undefined) {
        if (request.productIds && request.productIds.length > 0) {
          await coupon.related('products').sync(request.productIds, undefined, trx)
        } else {
          await coupon.related('products').detach([], trx)
        }
      }

      if (request.categoryIds !== undefined) {
        if (request.categoryIds && request.categoryIds.length > 0) {
          await coupon.related('categories').sync(request.categoryIds, undefined, trx)
        } else {
          await coupon.related('categories').detach([], trx)
        }
      }

      const percentageCoupon = coupon.percentageCoupon
      if (request.percentage !== undefined && percentageCoupon) {
        percentageCoupon.useTransaction(trx)
        percentageCoupon.merge({ percentage: request.percentage.toFixed(2) })
        await percentageCoupon.save()
      }
    })

    await coupon.load('percentageCoupon')
    logger.info('Successfully updated percentage coupon with ID: %s', couponId)

    if (actor) {
      await this.audit.log(actor, {
        event: 'marketing.coupon_updated',
        auditableType: 'Coupon',
        auditableId: coupon.id,
        oldValues,
        newValues: coupon.toJSON(),
        ctx,
      })
    }

    return coupon
  }
}
