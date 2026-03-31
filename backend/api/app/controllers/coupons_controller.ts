import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { CouponsService } from '#services/coupons_service'
import { CreateCouponRequestSchema, PageRequestSchema } from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import { z } from 'zod'

@inject()
export default class CouponsController {
  constructor(protected coupons: CouponsService) {}
  async index({ request, response }: HttpContext) {
    logger.info('Coupon index', { request, response })
    const validateRequest = PageRequestSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      logger.warn('Invalid coupon index request', validateRequest.error)
      return response.badRequest(validateRequest.error.message)
    }

    const coupons = await this.coupons.getCoupons(validateRequest.data)
    return response.ok(coupons)
  }

  async show({ params, response }: HttpContext) {
    const coupon = await this.coupons.getCoupon(params.id)
    return response.ok(coupon)
  }

  async store({ request, response }: HttpContext) {
    logger.info('Create coupon requested', { request, response })
    const validateRequest = CreateCouponRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Invalid create coupon request', validateRequest.error)
      return response.badRequest(validateRequest.error.message)
    }

    const coupon = await this.coupons.createCoupon(validateRequest.data)
    return response.created(coupon)
  }

  async destroy({ params, response }: HttpContext) {
    logger.info('Destroy coupon request', { params, response })
    const validateId = z.coerce.number().positive().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid create coupon request', validateId.error)
      return response.badRequest(validateId.error.message)
    }

    await this.coupons.deleteCoupon(validateId.data)
    return response.noContent()
  }
}
