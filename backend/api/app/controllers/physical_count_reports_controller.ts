import type { HttpContext } from '@adonisjs/core/http'
import PhysicalCountReportsService from '#services/physical_count_reports_service'
import { inject } from '@adonisjs/core'
import logger from '@adonisjs/core/services/logger'
import { z } from 'zod'
import {
  CreatePhysicalCountReportRequestSchema,
  PhysicalCountReportIndexRequestSchema,
} from '@pentacore/validators'
import { WarehouseScope } from '@pentacore/models'

@inject()
export default class PhysicalCountReportsController {
  constructor(protected physicalCountReports: PhysicalCountReportsService) {}
  async index({ auth, params, request, response }: HttpContext) {
    logger.info('Retrieving physical count reports index', { request, response })
    const validateWarehouseId = z.uuid().safeParse(params.warehouse_id)
    const validatePage = z
      .number()
      .int()
      .positive()
      .optional()
      .default(1)
      .safeParse(request.input('page'))

    if (!validateWarehouseId.success) {
      logger.error('Invalid warehouse ID for physical count reports index', { request, response })
      return response.badRequest(validateWarehouseId.error)
    }

    const user = auth.user!
    const allowedIds = user.warehouseAccess
    if (
      user.warehouseScope === WarehouseScope.SPECIFIC &&
      !allowedIds.includes(validateWarehouseId.data)
    ) {
      return response.forbidden('Access denied to this warehouse')
    }

    if (!validatePage.success) {
      logger.error('Invalid page parameter for physical count reports index', { request, response })
      return response.badRequest(validatePage.error)
    }

    try {
      const warehouseId = request.param('warehouse_id')
      const reports = await this.physicalCountReports.physicalCountReportsIndex(
        warehouseId,
        validatePage.data
      )

      logger.info('successfully retrieved physical count reports index', reports)
      return response.ok(reports)
    } catch (error) {
      logger.error(error)
      return response.internalServerError({ message: 'unable to retrieve physical count reports' })
    }
  }

  async store({ auth, request, response }: HttpContext) {
    logger.info('Creating new physical count report', { request, response })
    const validateRequest = CreatePhysicalCountReportRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.error('Invalid physical count report create request', { request, response })
      return response.badRequest(validateRequest.error)
    }

    const user = auth.user!
    const allowedIds = user.warehouseAccess
    if (
      user.warehouseScope === WarehouseScope.SPECIFIC &&
      !allowedIds.includes(validateRequest.data.warehouseId)
    ) {
      return response.forbidden('Access denied to this warehouse')
    }

    try {
      const report = await this.physicalCountReports.createPhysicalCountReport(
        auth.user!.id,
        validateRequest.data
      )

      logger.info('successfully created new physical count report', report)
      return response.ok(report)
    } catch (error) {
      logger.error(error)
      return response.internalServerError({ message: 'unable to create physical count report' })
    }
  }

  async show({ auth, request, params, response }: HttpContext) {
    logger.info('Retrieving physical count report show', { params })
    const validateWarehouseId = z.uuid().safeParse(params.id)
    const validateRequest = PhysicalCountReportIndexRequestSchema.safeParse(request.qs())

    if (!validateWarehouseId.success) {
      logger.error('Invalid warehouse ID for physical count report show', { params })
      return response.badRequest(validateWarehouseId.error)
    }

    const user = auth.user!
    const allowedIds = user.warehouseAccess
    if (
      user.warehouseScope === WarehouseScope.SPECIFIC &&
      !allowedIds.includes(params.warehouse_id || params.id)
    ) {
      // Note: the route might be /warehouse/:warehouse_id/physical-counts/:id
      // We should check both if they exist.
      const targetWarehouseId = params.warehouse_id || validateWarehouseId.data
      if (!allowedIds.includes(targetWarehouseId)) {
        return response.forbidden('Access denied to this warehouse')
      }
    }

    if (!validateRequest.success) {
      logger.error('Invalid query parameters for physical count report show', { params })
      return response.badRequest(validateRequest.error)
    }

    try {
      const warehouseId = params.warehouse_id
      const report = await this.physicalCountReports.getPhysicalCountReport(
        warehouseId,
        validateRequest.data
      )

      logger.info('successfully retrieved physical count report show', report)
      return response.ok(report)
    } catch (error) {
      logger.error(error)
      return response.internalServerError({ message: 'unable to retrieve physical count report' })
    }
  }
}
