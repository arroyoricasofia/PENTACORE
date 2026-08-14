import logger from '@adonisjs/core/services/logger'
import Coupon from '#models/coupon'
import { CouponType } from '@pentacore/models'
import { type UpdateValueCouponRequest } from '@pentacore/validators'
import { DateTime } from 'luxon'
import { type ModelAttributes } from '@adonisjs/lucid/types/model'
import db from '@adonisjs/lucid/services/db'
import type ValueCoupon from '#models/value_coupon'
import AuditService from '#services/audit_service'
import type User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'

@inject()
export class ValueCouponsService {
  constructor(protected audit: AuditService) {}
  async getCoupon(couponId: string) {
    logger.info('Retrieving value coupon with ID: %s', couponId)

    const coupon = await Coupon.query()
      .where('id', couponId)
      .andWhere('couponType', CouponType.VALUE)
      .preload('valueCoupon')
      .firstOrFail()
    logger.info('Retrieved value coupon with ID: %s', couponId)

    return coupon
  }

  async updateCoupon(
    couponId: string,
    request: UpdateValueCouponRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('Updating value coupon with ID: %s', couponId)

    const coupon = await this.getCoupon(couponId)
    const oldValues = coupon.toJSON()

    if (request.incrementRequired !== undefined || request.incrementValue !== undefined) {
      const reqIncrementReq =
        request.incrementRequired !== undefined
          ? request.incrementRequired
          : (coupon.valueCoupon?.incrementRequired ?? null)
      const reqIncrementVal =
        request.incrementValue !== undefined
          ? request.incrementValue
          : (coupon.valueCoupon?.incrementValue ?? null)

      if ((reqIncrementReq === null) !== (reqIncrementVal === null)) {
        throw new Error(
          'incrementRequired and incrementValue must both be provided or both be null'
        )
      }
    }

    await db.transaction(async (trx) => {
      const baseUpdates: Partial<ModelAttributes<Coupon>> = {}
      if (request.status !== undefined) baseUpdates.status = request.status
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

      const valueCoupon = coupon.valueCoupon
      if (Object.keys(valueUpdates).length > 0 && valueCoupon) {
        valueCoupon.useTransaction(trx)
        valueCoupon.merge(valueUpdates)
        await valueCoupon.save()
      }
    })

    await coupon.load('valueCoupon')
    logger.info('Successfully updated value coupon with ID: %s', couponId)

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
