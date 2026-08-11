import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { CouponsService } from '#services/coupons_service'
import {
  CreateCouponRequestSchema,
  GiveCouponRequestSchema,
  PageRequestSchema,
  CouponIndexSchema,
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
    const validateRequest = CouponIndexSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      logger.warn('Invalid coupon index request', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    const coupons = await this.coupons.getCoupons(validateRequest.data)
    return response.ok(coupons)
  }

  async show({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.COUPON_READ)
    logger.trace('Get coupon details requested', { params })

    const validateId = z.uuid().safeParse(params.id)
    if (!validateId.success) {
      return response.badRequest(validateId.error.message)
    }

    const coupon = await this.coupons.getCoupon(validateId.data)
    return response.ok(coupon)
  }

  async activeUsers({ logger, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.COUPON_READ)
    logger.trace('Coupon active users requested', { params, request })

    const validateId = z.uuid().safeParse(params.id)
    if (!validateId.success) {
      return response.badRequest(validateId.error.message)
    }

    const validateRequest = PageRequestSchema.safeParse(request.qs())
    if (!validateRequest.success) {
      logger.warn('Invalid coupon active users request', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    const activeUsers = await this.coupons.getCouponActiveUsers(
      validateId.data,
      validateRequest.data
    )
    return response.ok(activeUsers)
  }

  async usageHistory({ logger, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.COUPON_READ)
    logger.trace('Coupon usage history requested', { params, request })

    const validateId = z.uuid().safeParse(params.id)
    if (!validateId.success) {
      return response.badRequest(validateId.error.message)
    }

    const validateRequest = PageRequestSchema.safeParse(request.qs())
    if (!validateRequest.success) {
      logger.warn('Invalid coupon usage history request', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    const usageHistory = await this.coupons.getCouponUsageHistory(
      validateId.data,
      validateRequest.data
    )
    return response.ok(usageHistory)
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
