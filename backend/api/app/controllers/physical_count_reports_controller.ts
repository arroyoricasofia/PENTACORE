import type { HttpContext } from '@adonisjs/core/http'
import PhysicalCountReportsService from '#services/physical_count_reports_service'
import { inject } from '@adonisjs/core'
import { z } from 'zod'
import {
  CreatePhysicalCountReportRequestSchema,
  PhysicalCountReportIndexRequestSchema,
} from '@pentacore/validators'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class PhysicalCountReportsController {
  constructor(protected physicalCountReports: PhysicalCountReportsService) {}
  async index({ logger, params, request, response, bouncer }: HttpContext) {
    logger.trace('Retrieving physical count reports index', { request, response })
    const validateWarehouseId = z.uuid().safeParse(params.warehouse_id)
    const validatePage = z
      .number()
      .int()
      .positive()
      .optional()
      .default(1)
      .safeParse(request.input('page'))

    if (!validateWarehouseId.success) {
      logger.warn('Invalid warehouse ID for physical count reports index', { request, response })
      return response.badRequest(validateWarehouseId.error)
    }

    await bouncer
      .with(UnifiedPolicy)
      .authorize('warehouseAction', validateWarehouseId.data, PermissionAction.INVENTORY_READ)

    if (!validatePage.success) {
      logger.warn('Invalid page parameter for physical count reports index', { request, response })
      return response.badRequest(validatePage.error)
    }

    try {
      const warehouseId = request.param('warehouse_id')
      const reports = await this.physicalCountReports.physicalCountReportsIndex(
        warehouseId,
        validatePage.data
      )

      logger.trace('successfully retrieved physical count reports index', reports)
      return response.ok(reports)
    } catch (error) {
      logger.error(error)
      return response.internalServerError({ message: 'unable to retrieve physical count reports' })
    }
  }

  async store({ logger, auth, request, response, bouncer }: HttpContext) {
    logger.trace('Creating new physical count report', { request, response })
    const validateRequest = CreatePhysicalCountReportRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Invalid physical count report create request', { request, response })
      return response.badRequest(validateRequest.error.message)
    }

    await bouncer
      .with(UnifiedPolicy)
      .authorize(
        'warehouseAction',
        validateRequest.data.warehouseId,
        PermissionAction.INVENTORY_UPDATE
      )

    try {
      const report = await this.physicalCountReports.createPhysicalCountReport(
        auth.user!.id,
        validateRequest.data
      )

      logger.trace('successfully created new physical count report', report)
      return response.ok(report)
    } catch (error) {
      logger.error(error)
      return response.internalServerError({ message: 'unable to create physical count report' })
    }
  }

  async show({ logger, request, params, response, bouncer }: HttpContext) {
    logger.trace('Retrieving physical count report show', { params })
    const validateWarehouseId = z.uuid().safeParse(params.id)
    const validateRequest = PhysicalCountReportIndexRequestSchema.safeParse(request.qs())

    if (!validateWarehouseId.success) {
      logger.warn('Invalid warehouse ID for physical count report show', { params })
      return response.badRequest(validateWarehouseId.error)
    }

    const targetWarehouseId = params.warehouse_id || validateWarehouseId.data
    await bouncer
      .with(UnifiedPolicy)
      .authorize('warehouseAction', targetWarehouseId, PermissionAction.INVENTORY_READ)

    if (!validateRequest.success) {
      logger.warn('Invalid query parameters for physical count report show', { params })
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const warehouseId = params.warehouse_id
      const report = await this.physicalCountReports.getPhysicalCountReport(
        warehouseId,
        validateRequest.data
      )

      logger.trace('successfully retrieved physical count report show', report)
      return response.ok(report)
    } catch (error) {
      logger.error(error)
      return response.internalServerError({ message: 'unable to retrieve physical count report' })
    }
  }
}
