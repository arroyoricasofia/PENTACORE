import type { HttpContext } from '@adonisjs/core/http'
import { SalesService } from '#services/sales_service'
import { inject } from '@adonisjs/core'
import env from '#start/env'
import db from '@adonisjs/lucid/services/db'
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

  async downloadDataset({ logger, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.SALES_READ)

    const runId = request.qs().runId as string | undefined
    const modelApiUrl = env.get('MODEL_API_URL', 'http://localhost:8000')

    const upstreamUrl = runId
      ? `${modelApiUrl}/pipeline/dataset/download?run_id=${encodeURIComponent(runId)}`
      : `${modelApiUrl}/pipeline/dataset/download`

    try {
      const upstream = await fetch(upstreamUrl)

      if (upstream.status === 404) {
        return response.notFound({
          message: 'Preprocessed dataset not found. Run the pipeline first.',
        })
      }

      if (!upstream.ok) {
        logger.error('Model service returned non-OK status for dataset download', {
          status: upstream.status,
        })
        return response.internalServerError({
          message: 'Unable to fetch preprocessed dataset from model service.',
        })
      }

      const contentDisposition =
        upstream.headers.get('content-disposition') ??
        `attachment; filename="preprocessed_weekly_demand.csv"`
      const contentType = upstream.headers.get('content-type') ?? 'text/csv'

      response.header('Content-Disposition', contentDisposition)
      response.header('Content-Type', contentType)

      const buffer = await upstream.arrayBuffer()
      return response.send(Buffer.from(buffer))
    } catch (error) {
      logger.error('Unable to proxy dataset download from model service', error)
      return response.internalServerError({ message: 'Unable to fetch preprocessed dataset.' })
    }
  }

  async downloadQuarterlyReport({ logger, request, response, auth, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.SALES_READ)

    try {
      const user = auth.user!
      await user.load('warehouses')

      const allowedWarehouses = user.warehouseAccess ?? null
      const isRestricted = user.warehouseScope === WarehouseScope.SPECIFIC

      const qs = request.qs()
      const warehouseId = qs.warehouseId as string | undefined
      const rawQuarter = qs.quarter
      const rawYear = qs.year
      const quarter =
        rawQuarter !== undefined &&
        rawQuarter !== null &&
        rawQuarter !== 'undefined' &&
        rawQuarter !== '' &&
        !Number.isNaN(Number(rawQuarter))
          ? Number(rawQuarter)
          : undefined
      const year =
        rawYear !== undefined &&
        rawYear !== null &&
        rawYear !== 'undefined' &&
        rawYear !== '' &&
        !Number.isNaN(Number(rawYear))
          ? Number(rawYear)
          : undefined
      const startDate =
        qs.startDate && qs.startDate !== 'undefined' ? (qs.startDate as string) : undefined
      const endDate = qs.endDate && qs.endDate !== 'undefined' ? (qs.endDate as string) : undefined
      const format = (qs.format as string | undefined)?.toLowerCase() === 'pdf' ? 'pdf' : 'csv'

      if (!warehouseId) {
        return response.badRequest({ message: 'warehouseId is required' })
      }

      // Enforce warehouse-level access control
      if (isRestricted && allowedWarehouses && !allowedWarehouses.includes(warehouseId)) {
        return response.forbidden({ message: 'You do not have access to this warehouse.' })
      }

      if (quarter !== undefined && (quarter < 1 || quarter > 4 || !Number.isInteger(quarter))) {
        return response.badRequest({ message: 'quarter must be an integer between 1 and 4' })
      }

      // Resolve warehouse name for use in the report and filename
      const warehouseRow = await db
        .from('warehouses')
        .where('id', warehouseId)
        .select('name')
        .first()
      if (!warehouseRow) {
        return response.notFound({ message: 'Warehouse not found.' })
      }
      const warehouseName: string = warehouseRow.name ?? 'Unknown Warehouse'

      if (format === 'pdf') {
        const { pdfBuffer, fileName } = await this.sales.generateQuarterlySalesReportPdf(
          warehouseId,
          warehouseName,
          user,
          quarter,
          year,
          startDate,
          endDate
        )

        response.header('Content-Type', 'application/pdf')
        response.header('Content-Disposition', `inline; filename="${fileName}"`)
        return response.send(pdfBuffer)
      }

      const { buffer, filename } = await this.sales.generateQuarterlySalesCsv(
        warehouseId,
        warehouseName,
        quarter,
        year,
        startDate,
        endDate
      )

      response.header('Content-Type', 'text/csv; charset=utf-8')
      response.header('Content-Disposition', `attachment; filename="${filename}"`)
      return response.send(buffer)
    } catch (error) {
      logger.error('Unable to generate quarterly sales report', error)
      return response.internalServerError({ message: 'Unable to generate quarterly sales report.' })
    }
  }
}
