import type { HttpContext } from '@adonisjs/core/http'
import { SalesService } from '#services/sales_service'
import { inject } from '@adonisjs/core'
import { SalesIndexRequestSchema, SalesPredictionsRequestSchema } from '@pentacore/validators'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction, WarehouseScope } from '@pentacore/models'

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

    const body = request.body()
    const features = body.features || []

    try {
      const predictions = await this.sales.getForecast(features)
      return response.ok({ predictions })
    } catch (error) {
      return response.internalServerError({ message: 'Failed to generate forecast' })
    }
  }

  async getPredictions({ logger, request, response, auth, bouncer }: HttpContext) {
    logger.trace('Fetching model predictions data', request.qs())
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.SALES_READ)

    const validateRequest = SalesPredictionsRequestSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      logger.warn('Invalid predictions query params', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const user = auth.user!
      await user.load('warehouses')

      const predictions = await this.sales.getPredictions(validateRequest.data, user)
      return response.ok(predictions)
    } catch (error) {
      logger.error('Unable to fetch model predictions', error)
      return response.internalServerError({ message: 'Unable to fetch model predictions' })
    }
  }

  async getPredictionsStatus({ logger, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.SALES_READ)
    try {
      const status = await this.sales.getPredictionsStatus()
      return response.ok(status)
    } catch (error) {
      logger.error('Unable to fetch predictions status', error)
      return response.internalServerError({ message: 'Unable to fetch predictions status' })
    }
  }

  async getHistoricalDemand({ logger, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.SALES_READ)

    const skuId = request.qs().skuId as string | undefined
    const storeId = request.qs().storeId as string | undefined

    if (!skuId) {
      return response.badRequest({ message: 'skuId is required' })
    }

    try {
      const data = await this.sales.getHistoricalDemand(skuId, storeId)
      return response.ok(data)
    } catch (error) {
      logger.error('Unable to fetch historical demand', error)
      return response.internalServerError({ message: 'Unable to fetch historical demand' })
    }
  }

  async getSkuMetrics({ logger, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.SALES_READ)

    const skuId = request.qs().skuId as string | undefined
    const storeId = request.qs().storeId as string | undefined

    if (!skuId) {
      return response.badRequest({ message: 'skuId is required' })
    }

    try {
      const data = await this.sales.getSkuLevelMetrics(skuId, storeId)
      return response.ok(data)
    } catch (error) {
      logger.error('Unable to compute SKU-level metrics', error)
      return response.internalServerError({ message: 'Unable to compute SKU-level metrics' })
    }
  }

  async getForecastVariance({ logger, request, response, auth }: HttpContext) {
    try {
      const user = auth.user!
      await user.load('warehouses')

      const warehouseId = request.qs().warehouseId as string | undefined

      const allowedWarehouses = user.warehouseAccess ?? null
      const isRestricted = user.warehouseScope === WarehouseScope.SPECIFIC

      let activeWarehouseIds: string[] | null = null
      if (warehouseId) {
        if (isRestricted && allowedWarehouses) {
          if (allowedWarehouses.includes(warehouseId)) {
            activeWarehouseIds = [warehouseId]
          } else {
            activeWarehouseIds = allowedWarehouses
          }
        } else {
          activeWarehouseIds = [warehouseId]
        }
      } else {
        activeWarehouseIds = isRestricted ? allowedWarehouses : null
      }

      const data = await this.sales.getForecastVariance(activeWarehouseIds)
      return response.ok(data)
    } catch (error) {
      logger.error('Unable to compute forecast variance', error)
      return response.internalServerError({ message: 'Unable to compute forecast variance' })
    }
  }
}
