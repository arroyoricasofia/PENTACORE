import type { HttpContext } from '@adonisjs/core/http'
import logger from '@adonisjs/core/services/logger'
import { SalesService } from '#services/sales_service'
import { inject } from '@adonisjs/core'
import { SalesIndexRequestSchema } from '@pentacore/validators'

@inject()
export default class SalesController {
  constructor(protected sales: SalesService) {}

  async index({ request, response }: HttpContext) {
    logger.info('Fetching sales', request.qs())

    const validateRequest = SalesIndexRequestSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      logger.warn('Invalid sales index params', validateRequest.error.message)
      return response.badRequest(validateRequest.error)
    }

    try {
      const sales = await this.sales.getSales(validateRequest.data)
      return response.ok({ data: sales })
    } catch (error) {
      logger.error('Unable to fetch sales', error)
      return response.internalServerError({ message: 'Unable to fetch sales' })
    }
  }
}
