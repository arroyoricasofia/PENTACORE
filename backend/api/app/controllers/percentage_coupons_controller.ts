import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { PercentageCouponsService } from '#services/percentage_coupons_service'
import { z } from 'zod'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class PercentageCouponsController {
  constructor(protected percentageCoupons: PercentageCouponsService) {}
  async show({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.COUPON_READ)
    logger.trace('Retrieve percentage coupon request with ID: %d', params.id)
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid coupon ID', validateId.error.message)
      return response.badRequest(validateId.error.message)
    }

    const coupon = await this.percentageCoupons.getCoupon(validateId.data)
    return response.ok(coupon)
  }

  async update({ bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.COUPON_MANAGE)
  }
}
