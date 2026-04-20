import type { HttpContext } from '@adonisjs/core/http'
import logger from '@adonisjs/core/services/logger'
import { SalesService } from '#services/sales_service'
import { inject } from '@adonisjs/core'
import { SalesIndexRequestSchema } from '@pentacore/validators'

@inject()
export default class SalesController {
  constructor(protected sales: SalesService) {}

  async index({ request, response, auth }: HttpContext) {
    logger.info('Fetching sales dashboard data', request.qs())

    const validateRequest = SalesIndexRequestSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      logger.warn('Invalid sales index params', validateRequest.error.message)
      return response.badRequest(validateRequest.error)
    }

    try {
      const user = auth.user!
      await user.load('warehouses')

      const sales = await this.sales.getSales(validateRequest.data, user)
      return response.ok(sales)
    } catch (error) {
      logger.error('Unable to fetch sales', error)
      return response.internalServerError({ message: 'Unable to fetch sales' })
    }
  }

  // Individual endpoints for more granular control if needed
  async summary({ request, response, auth }: HttpContext) {
    const validateRequest = SalesIndexRequestSchema.safeParse(request.qs())
    if (!validateRequest.success) return response.badRequest(validateRequest.error)

    const user = auth.user!
    await user.load('warehouses')

    const sales = await this.sales.getSales(validateRequest.data, user)
    return response.ok(sales.summary)
  }

  async timeSeries({ request, response, auth }: HttpContext) {
    const validateRequest = SalesIndexRequestSchema.safeParse(request.qs())
    if (!validateRequest.success) return response.badRequest(validateRequest.error)

    const user = auth.user!
    await user.load('warehouses')

    const sales = await this.sales.getSales(validateRequest.data, user)
    return response.ok(sales.timeSeries)
  }

  async performance({ request, response, auth }: HttpContext) {
    const validateRequest = SalesIndexRequestSchema.safeParse(request.qs())
    if (!validateRequest.success) return response.badRequest(validateRequest.error)

    const user = auth.user!
    await user.load('warehouses')

    const sales = await this.sales.getSales(validateRequest.data, user)
    return response.ok(sales.productPerformance)
  }

  async stockoutRisk({ response, auth }: HttpContext) {
    const user = auth.user!
    await user.load('warehouses')

    const sales = await this.sales.getSales(
      {
        fromDate: undefined,
        toDate: undefined,
        groupBy: 'day',
        limit: 20,
      },
      user
    )
    return response.ok(sales.stockoutRisk)
  }
}
