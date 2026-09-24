import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { DiscrepancyReportsService } from '#services/discrepancy_reports_service'
import {
  ApproveDiscrepancyReportRequestSchema,
  CreateDiscrepancyReportRequestSchema,
  DiscrepancyReportIndexParamsSchema,
  RejectDiscrepancyReportRequestSchema,
  UpdateDiscrepancyReportRequestSchema,
} from '@pentacore/validators'
import { z } from 'zod'
import UnifiedPolicy from '#policies/unified_policy'
import { FileResourceType, PermissionAction } from '@pentacore/models'
import { FilesService } from '#services/files_service'

@inject()
export default class DiscrepancyReportsController {
  constructor(
    protected discrepancyReports: DiscrepancyReportsService,
    protected filesService: FilesService
  ) {}

  async index({ logger, request, response, auth, bouncer }: HttpContext) {
    logger.trace('DiscrepancyReportsController index called')
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.DISCREPANCIES_READ)

    const validateRequest = DiscrepancyReportIndexParamsSchema.safeParse(request.qs())
    if (!validateRequest.success) {
      return response.badRequest(validateRequest.error.message)
    }

    const user = auth.user!
    await user.load('warehouses')

    try {
      const reports = await this.discrepancyReports.discrepancyReportsIndex(
        validateRequest.data,
        user
      )
      return response.ok(reports)
    } catch (error) {
      logger.error('Failed to retrieve discrepancy reports', { error })
      return response.internalServerError({ message: 'Unable to retrieve discrepancy reports' })
    }
  }

  async store({ logger, request, response, auth, bouncer }: HttpContext) {
    logger.trace('DiscrepancyReportsController store called')
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.DISCREPANCIES_CREATE)

    const validateRequest = CreateDiscrepancyReportRequestSchema.safeParse(request.body())
    if (!validateRequest.success) {
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const report = await this.discrepancyReports.createDiscrepancyReport(
        auth.user!.id,
        validateRequest.data,
        auth.user!,
        request.ctx
      )
      return response.created(report)
    } catch (error) {
      logger.error('Failed to create discrepancy report', { error })
      return response.internalServerError({
        message: error instanceof Error ? error.message : 'Unable to create discrepancy report',
      })
    }
  }

  async show({ logger, params, response, bouncer }: HttpContext) {
    logger.trace('DiscrepancyReportsController show called', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.DISCREPANCIES_READ)

    const validateId = z.string().min(1).safeParse(params.id)
    if (!validateId.success) {
      return response.badRequest(validateId.error.message)
    }

    try {
      const report = await this.discrepancyReports.getDiscrepancyReport(params.id)
      return response.ok(report)
    } catch (error: any) {
      if (error?.name === 'E_ROW_NOT_FOUND') {
        logger.warn('Discrepancy report not found with ID/reference:', { id: params.id })
        return response.notFound({ message: 'Discrepancy report not found' })
      }
      logger.error('Failed to retrieve discrepancy report', { id: params.id, error })
      return response.internalServerError({ message: 'Unable to retrieve discrepancy report' })
    }
  }

  async update({ logger, params, request, response, auth, bouncer }: HttpContext) {
    logger.trace('DiscrepancyReportsController update called', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.DISCREPANCIES_CREATE)

    const validateId = z.uuid().safeParse(params.id)
    if (!validateId.success) {
      return response.badRequest(validateId.error.message)
    }

    const validateRequest = UpdateDiscrepancyReportRequestSchema.safeParse(request.body())
    if (!validateRequest.success) {
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const report = await this.discrepancyReports.updateDiscrepancyReport(
        params.id,
        validateRequest.data,
        auth.user!,
        request.ctx
      )
      return response.ok(report)
    } catch (error) {
      logger.error('Failed to update discrepancy report', { id: params.id, error })
      return response.internalServerError({
        message: error instanceof Error ? error.message : 'Unable to update discrepancy report',
      })
    }
  }

  async destroy({ logger, params, response, auth, bouncer, request }: HttpContext) {
    logger.trace('DiscrepancyReportsController destroy called', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.DISCREPANCIES_CREATE)

    const validateId = z.uuid().safeParse(params.id)
    if (!validateId.success) {
      return response.badRequest(validateId.error.message)
    }

    try {
      await this.discrepancyReports.deleteDiscrepancyReport(params.id, auth.user!, request.ctx)
      return response.noContent()
    } catch (error) {
      logger.error('Failed to delete discrepancy report', { id: params.id, error })
      return response.internalServerError({
        message: error instanceof Error ? error.message : 'Unable to delete discrepancy report',
      })
    }
  }

  async approve({ logger, params, request, response, auth, bouncer }: HttpContext) {
    logger.trace('DiscrepancyReportsController approve called', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.DISCREPANCIES_APPROVE)

    const validateId = z.uuid().safeParse(params.id)
    if (!validateId.success) {
      return response.badRequest(validateId.error.message)
    }

    const validateRequest = ApproveDiscrepancyReportRequestSchema.safeParse(request.body())
    if (!validateRequest.success) {
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const report = await this.discrepancyReports.approveDiscrepancyReport(
        params.id,
        auth.user!.id,
        validateRequest.data.remarks,
        auth.user!,
        request.ctx
      )
      return response.ok(report)
    } catch (error) {
      logger.error('Failed to approve discrepancy report', { id: params.id, error })
      return response.internalServerError({
        message: error instanceof Error ? error.message : 'Unable to approve discrepancy report',
      })
    }
  }

  async reject({ logger, params, request, response, auth, bouncer }: HttpContext) {
    logger.trace('DiscrepancyReportsController reject called', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.DISCREPANCIES_APPROVE)

    const validateId = z.uuid().safeParse(params.id)
    if (!validateId.success) {
      return response.badRequest(validateId.error.message)
    }

    const validateRequest = RejectDiscrepancyReportRequestSchema.safeParse(request.body())
    if (!validateRequest.success) {
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const report = await this.discrepancyReports.rejectDiscrepancyReport(
        params.id,
        auth.user!.id,
        validateRequest.data.remarks,
        auth.user!,
        request.ctx
      )
      return response.ok(report)
    } catch (error) {
      logger.error('Failed to reject discrepancy report', { id: params.id, error })
      return response.internalServerError({
        message: error instanceof Error ? error.message : 'Unable to reject discrepancy report',
      })
    }
  }

  async uploadAttachment({ logger, request, response, auth, bouncer }: HttpContext) {
    logger.trace('DiscrepancyReportsController uploadAttachment called')
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.DISCREPANCIES_CREATE)

    const file = request.file('file', {
      size: '25mb',
      extnames: ['jpg', 'jpeg', 'png', 'webp', 'mp4', 'mov', 'webm'],
    })

    if (!file) {
      return response.badRequest({ message: 'File is required' })
    }

    if (!file.isValid) {
      return response.badRequest({ message: file.errors })
    }

    try {
      const uploadedFile = await this.filesService.uploadMultipart(file, {
        resourceType: FileResourceType.DISCREPANCY_REPORT,
        resourceId: null,
        uploadedBy: auth.user!.id,
        folder: 'discrepancy-reports',
      })
      return response.created({ url: uploadedFile.url, fileId: uploadedFile.id })
    } catch (error) {
      logger.error('Failed to upload file attachment', { error })
      return response.internalServerError({ message: 'Unable to upload file attachment' })
    }
  }
}
