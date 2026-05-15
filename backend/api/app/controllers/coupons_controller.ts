import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { CouponsService } from '#services/coupons_service'
import {
  CreateCouponRequestSchema,
  GiveCouponRequestSchema,
  PageRequestSchema,
} from '@pentacore/validators'
import { z } from 'zod'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class CouponsController {
  constructor(protected coupons: CouponsService) {}

  async index({ logger, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.COUPON_READ)
    logger.trace('Coupon index', { request, response })
    const validateRequest = PageRequestSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      logger.warn('Invalid coupon index request', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    const coupons = await this.coupons.getCoupons(validateRequest.data)
    return response.ok(coupons)
  }

  async show({ params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.COUPON_READ)
    const coupon = await this.coupons.getCoupon(params.id)
    return response.ok(coupon)
  }

  async store({ logger, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.COUPON_MANAGE)
    logger.trace('Create coupon requested', { request, response })
    const validateRequest = CreateCouponRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Invalid create coupon request', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    const coupon = await this.coupons.createCoupon(validateRequest.data)
    return response.created(coupon)
  }

  async destroy({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.COUPON_MANAGE)
    logger.trace('Destroy coupon request', { params, response })
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid destroy coupon request', validateId.error)
      return response.badRequest(validateId.error.message)
    }

    await this.coupons.deleteCoupon(validateId.data)
    return response.noContent()
  }

  async give({ auth, logger, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.COUPON_MANAGE)
    logger.trace('Give coupon to customer request', { params })

    const validateId = z.uuid().safeParse(params.id)
    if (!validateId.success) {
      return response.badRequest(validateId.error.message)
    }

    const validateBody = GiveCouponRequestSchema.safeParse(request.body())
    if (!validateBody.success) {
      logger.warn('Invalid give coupon request', validateBody.error)
      return response.badRequest(validateBody.error.message)
    }

    const actor = auth.getUserOrFail()
    const result = await this.coupons.giveCoupon(validateId.data, validateBody.data, actor)
    return response.ok(result)
  }
}
