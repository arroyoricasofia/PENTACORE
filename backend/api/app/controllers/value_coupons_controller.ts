import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { ValueCouponsService } from '#services/value_coupons_service'
import { z } from 'zod'
import { UpdateValueCouponSchema } from '@pentacore/validators'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class ValueCouponsController {
  constructor(protected valueCoupons: ValueCouponsService) {}
  async show({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.COUPON_READ)
    logger.trace('Retrieve value coupon request with ID: %s', params.id)
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid coupon ID', validateId.error.message)
      return response.badRequest(validateId.error.message)
    }

    const coupon = await this.valueCoupons.getCoupon(validateId.data)
    return response.ok(coupon)
  }

  async update({ logger, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.COUPON_MANAGE)
    logger.trace('Update value coupon request with ID: %d', request.id)
    const validateId = z.uuid().safeParse(params.id)
    const validateRequest = UpdateValueCouponSchema.safeParse(request.body())

    if (!validateId.success) {
      logger.warn('Invalid coupon ID', validateId.error.message)
      return response.badRequest(validateId.error.message)
    }
    if (!validateRequest.success) {
      logger.warn('Invalid update value coupon request', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    const coupon = await this.valueCoupons.updateCoupon(validateId.data, validateRequest.data)
    return response.ok(coupon)
  }
}
