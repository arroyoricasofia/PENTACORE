import type { HttpContext } from '@adonisjs/core/http'
import { SalesService } from '#services/sales_service'
import { inject } from '@adonisjs/core'
import { SalesIndexRequestSchema } from '@pentacore/validators'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class SalesController {
  constructor(protected sales: SalesService) {}

  async index({ logger, request, response, auth, bouncer }: HttpContext) {
    logger.trace('Fetching sales dashboard data', request.qs())
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.SALES_READ)

    const validateRequest = SalesIndexRequestSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      logger.warn('Invalid sales index params', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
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
  async summary({ request, response, auth, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.SALES_READ)
    const validateRequest = SalesIndexRequestSchema.safeParse(request.qs())
    if (!validateRequest.success) return response.badRequest(validateRequest.error.message)

    const user = auth.user!
    await user.load('warehouses')

    const sales = await this.sales.getSales(validateRequest.data, user)
    return response.ok(sales.summary)
  }

  async timeSeries({ request, response, auth, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.SALES_READ)
    const validateRequest = SalesIndexRequestSchema.safeParse(request.qs())
    if (!validateRequest.success) return response.badRequest(validateRequest.error.message)

    const user = auth.user!
    await user.load('warehouses')

    const sales = await this.sales.getSales(validateRequest.data, user)
    return response.ok(sales.timeSeries)
  }

  async performance({ request, response, auth, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.SALES_READ)
    const validateRequest = SalesIndexRequestSchema.safeParse(request.qs())
    if (!validateRequest.success) return response.badRequest(validateRequest.error.message)

    const user = auth.user!
    await user.load('warehouses')

    const sales = await this.sales.getSales(validateRequest.data, user)
    return response.ok(sales.productPerformance)
  }

  async stockoutRisk({ response, auth, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.SALES_READ)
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

  async forecast({ request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.SALES_READ)

    // Extract features from the request body
    const body = request.body()
    const features = body.features || []

    try {
      const predictions = await this.sales.getForecast(features)
      return response.ok({ predictions })
    } catch (error) {
      return response.internalServerError({ message: 'Failed to generate forecast' })
    }
  }
}
