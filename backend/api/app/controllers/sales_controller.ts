import type { HttpContext } from '@adonisjs/core/http'
import { SalesService } from '#services/sales_service'
import { inject } from '@adonisjs/core'
import {
  SalesPredictionsRequestSchema,
  SalesChartDataRequestSchema,
  UpdateStockLevelsRequestSchema,
} from '@pentacore/validators'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction, WarehouseScope } from '@pentacore/models'

@inject()
export default class SalesController {
  constructor(protected sales: SalesService) {}

  async performance({ logger, request, response, auth, bouncer }: HttpContext) {
    logger.trace('Fetching product performance table data', request.qs())
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.SALES_READ)

    try {
      const user = auth.user!
      await user.load('warehouses')

      const allowedWarehouses = user.warehouseAccess ?? null
      const isRestricted = user.warehouseScope === WarehouseScope.SPECIFIC

      let activeWarehouseIds: string[] | null = null
      const warehouseId = request.qs().warehouseId as string | undefined

      if (warehouseId) {
        if (isRestricted && allowedWarehouses) {
          activeWarehouseIds = allowedWarehouses.includes(warehouseId)
            ? [warehouseId]
            : allowedWarehouses
        } else {
          activeWarehouseIds = [warehouseId]
        }
      } else {
        activeWarehouseIds = isRestricted ? allowedWarehouses : null
      }

      const data = await this.sales.getProductPerformance(activeWarehouseIds)
      return response.ok(data)
    } catch (error) {
      logger.error('Unable to fetch product performance', error)
      return response.internalServerError({ message: 'Unable to fetch product performance' })
    }
  }

  async chartData({ logger, request, response, bouncer }: HttpContext) {
    logger.trace('Fetching ECharts chart data', request.qs())
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.SALES_READ)

    const validateRequest = SalesChartDataRequestSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      logger.warn('Invalid chart-data query params', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const data = await this.sales.getChartData(validateRequest.data)
      return response.ok(data)
    } catch (error) {
      logger.error('Unable to fetch chart data', error)
      return response.internalServerError({ message: 'Unable to fetch chart data' })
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
  async updateStockLevels({ logger, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.SALES_READ)

    const validateRequest = UpdateStockLevelsRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Invalid stock-levels body', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    try {
      await this.sales.updateStockLevels(validateRequest.data)
      return response.ok({ message: 'Stock levels updated successfully' })
    } catch (error) {
      logger.error('Unable to update stock levels', error)
      return response.internalServerError({ message: 'Unable to update stock levels' })
    }
  }

  async getModelAnalytics({ logger, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.SALES_READ)

    const qs = request.qs()
    const filters = {
      status: qs.status as string | undefined,
      trainingType: qs.trainingType as string | undefined,
      startDate: qs.startDate as string | undefined,
      endDate: qs.endDate as string | undefined,
    }

    try {
      const data = await this.sales.getModelReliabilityAnalytics(filters)
      return response.ok(data)
    } catch (error) {
      logger.error('Unable to fetch model analytics', error)
      return response.internalServerError({ message: 'Unable to fetch model analytics' })
    }
  }

  async operationalKpis({ logger, request, response, auth, bouncer }: HttpContext) {
    logger.trace('Fetching operational KPIs', request.qs())
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.SALES_READ)

    try {
      const user = auth.user!
      await user.load('warehouses')

      const allowedWarehouses = user.warehouseAccess ?? null
      const isRestricted = user.warehouseScope === WarehouseScope.SPECIFIC

      let activeWarehouseIds: string[] | null = null
      const warehouseId = request.qs().warehouseId as string | undefined

      if (warehouseId) {
        if (isRestricted && allowedWarehouses) {
          activeWarehouseIds = allowedWarehouses.includes(warehouseId)
            ? [warehouseId]
            : allowedWarehouses
        } else {
          activeWarehouseIds = [warehouseId]
        }
      } else {
        activeWarehouseIds = isRestricted ? allowedWarehouses : null
      }

      const data = await this.sales.getOperationalKpis(activeWarehouseIds)
      return response.ok(data)
    } catch (error) {
      logger.error('Unable to fetch operational KPIs', error)
      return response.internalServerError({ message: 'Unable to fetch operational KPIs' })
    }
  }

  async topStockoutRisks({ logger, request, response, auth, bouncer }: HttpContext) {
    logger.trace('Fetching top stockout risks', request.qs())
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.SALES_READ)

    try {
      const user = auth.user!
      await user.load('warehouses')

      const allowedWarehouses = user.warehouseAccess ?? null
      const isRestricted = user.warehouseScope === WarehouseScope.SPECIFIC

      let activeWarehouseIds: string[] | null = null
      const warehouseId = request.qs().warehouseId as string | undefined

      if (warehouseId) {
        if (isRestricted && allowedWarehouses) {
          activeWarehouseIds = allowedWarehouses.includes(warehouseId)
            ? [warehouseId]
            : allowedWarehouses
        } else {
          activeWarehouseIds = [warehouseId]
        }
      } else {
        activeWarehouseIds = isRestricted ? allowedWarehouses : null
      }

      const limit = Number(request.qs().limit ?? 5)
      const data = await this.sales.getTopStockoutRisks(activeWarehouseIds, limit)
      return response.ok(data)
    } catch (error) {
      logger.error('Unable to fetch top stockout risks', error)
      return response.internalServerError({ message: 'Unable to fetch top stockout risks' })
    }
  }
}
