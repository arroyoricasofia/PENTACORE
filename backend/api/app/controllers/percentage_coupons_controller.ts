import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { PercentageCouponsService } from '#services/percentage_coupons_service'
import { z } from 'zod'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

import { UpdatePercentageCouponSchema } from '@pentacore/validators'

@inject()
export default class PercentageCouponsController {
  constructor(protected percentageCoupons: PercentageCouponsService) {}
  async show({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.COUPON_READ)
    logger.trace('Retrieve percentage coupon request with ID: %s', params.id)
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid coupon ID', validateId.error.message)
      return response.badRequest(validateId.error.message)
    }

    const coupon = await this.percentageCoupons.getCoupon(validateId.data)
    return response.ok(coupon)
  }

  async update({ auth, logger, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.COUPON_MANAGE)
    logger.trace('Update percentage coupon request with ID: %s', params.id)
    const validateId = z.uuid().safeParse(params.id)
    const validateRequest = UpdatePercentageCouponSchema.safeParse(request.body())

    if (!validateId.success) {
      logger.warn('Invalid coupon ID', validateId.error.message)
      return response.badRequest(validateId.error.message)
    }
    if (!validateRequest.success) {
      logger.warn('Invalid update percentage coupon request', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    const actor = auth.getUserOrFail()
    const coupon = await this.percentageCoupons.updateCoupon(
      validateId.data,
      validateRequest.data,
      actor
    )
    return response.ok(coupon)
  }
}
