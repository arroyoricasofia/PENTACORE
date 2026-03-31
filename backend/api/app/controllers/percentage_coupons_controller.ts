import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { PercentageCouponsService } from '#services/percentage_coupons_service'
import logger from '@adonisjs/core/services/logger'
import { z } from 'zod'

@inject()
export default class PercentageCouponsController {
  constructor(protected percentageCoupons: PercentageCouponsService) {}
  async show({ params, response }: HttpContext) {
    logger.info('Retrieve percentage coupon request with ID: %d', params.id)
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid coupon ID', validateId.error.message)
      return response.badRequest(validateId.error.message)
    }

    const coupon = await this.percentageCoupons.getCoupon(validateId.data)
    return response.ok(coupon)
  }

  async update({}: HttpContext) {}
}
