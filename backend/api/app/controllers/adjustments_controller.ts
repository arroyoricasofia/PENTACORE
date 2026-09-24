import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import AdjustmentsService from '#services/adjustments_service'
import {
  AdjustmentCreateRequestSchema,
  AdjustmentIndexRequestSchema,
  AdjustmentUpdateInfoRequestSchema,
} from '@pentacore/validators'
import { z } from 'zod'
import UnifiedPolicy from '#policies/unified_policy'
import { FileResourceType, PermissionAction } from '@pentacore/models'
import { FilesService } from '#services/files_service'

@inject()
export default class AdjustmentsController {
  constructor(
    protected adjustments: AdjustmentsService,
    protected filesService: FilesService
  ) {}

  async index({ logger, request, response, auth, bouncer }: HttpContext) {
    logger.trace('Retrieving adjustments index', { request, response })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.ADJUSTMENT_READ)
    const validateRequest = AdjustmentIndexRequestSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      logger.warn('Invalid adjustment index request', { request, response })
      return response.badRequest(validateRequest.error.message)
    }

    const user = auth.user!
    await user.load('warehouses')

    try {
      const adjustments = await this.adjustments.adjustmentsIndex(validateRequest.data, user)

      logger.info('successfully retrieved adjustments')
      return response.ok(adjustments)
    } catch (error) {
      logger.error(error)
      return response.internalServerError({ message: 'unable to retrieve adjustments' })
    }
  }

  async store({ logger, auth, request, response, bouncer }: HttpContext) {
    logger.trace('Creating new adjustment request', { request, response })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.ADJUSTMENT_CREATE)
    const validateRequest = AdjustmentCreateRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Invalid adjustment create request', { request, response })
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const adjustment = await this.adjustments.createAdjustment(
        auth.user!.id,
        validateRequest.data
      )

      logger.info('successfully created new adjustment request', adjustment)
      return response.ok(adjustment)
    } catch (error) {
      logger.error('unable to create new adjustment request', error)
      return response.internalServerError({
        message: error instanceof Error ? error.message : 'unable to create new adjustment request',
      })
    }
  }

  async show({ logger, params, response, bouncer }: HttpContext) {
    logger.trace('Retrieving adjustments show', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.ADJUSTMENT_READ)
    const { id } = params

    const validateId = z.string().min(1).safeParse(id)

    if (!validateId.success) {
      logger.warn('Invalid adjustment ID', { params })
      return response.badRequest(validateId.error)
    }

    try {
      const adjustmentDetails = await this.adjustments.getAdjustmentDetails(id)

      logger.info('successfully retrieved adjustment details', adjustmentDetails)
      return response.ok(adjustmentDetails)
    } catch (error: any) {
      if (error?.name === 'E_ROW_NOT_FOUND') {
        logger.warn('Adjustment not found with ID/reference:', { id })
        return response.notFound({ message: 'Adjustment not found' })
      }
      logger.error('unable to retrieve adjustment details', error)
      return response.internalServerError({ message: 'unable to retrieve adjustment details' })
    }
  }

  async update({ logger, params, request, response, bouncer }: HttpContext) {
    logger.trace('Updating adjustment information', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.ADJUSTMENT_CREATE)
    const validateId = z.uuid().safeParse(params.id)
    const validateRequest = AdjustmentUpdateInfoRequestSchema.safeParse(request.body())

    if (!validateId.success) {
      logger.warn('Invalid adjustment ID', { params })
      return response.badRequest(validateId)
    }

    if (!validateRequest.success) {
      logger.warn('Invalid adjustment update request', { params, request })
      return response.badRequest(validateRequest)
    }

    try {
      const updatedAdjustment = await this.adjustments.updateAdjustment(
        params.id,
        validateRequest.data
      )

      logger.info('successfully updated adjustment information', updatedAdjustment)
      return response.ok(updatedAdjustment)
    } catch (error) {
      logger.error('unable to update adjustment information', error)
      return response.internalServerError({
        message: error instanceof Error ? error.message : 'unable to update adjustment information',
      })
    }
  }

  async destroy({ logger, params, response, bouncer }: HttpContext) {
    logger.trace('Deleting adjustment request', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.ADJUSTMENT_CREATE)
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid adjustment ID', { params })
      return response.badRequest(validateId)
    }

    try {
      await this.adjustments.deleteAdjustment(params.id)

      logger.info('successfully deleted adjustment request', { adjustmentId: params.id })
      return response.ok({ message: 'adjustment request deleted successfully' })
    } catch (error) {
      logger.error('unable to delete adjustment request', error)
      return response.internalServerError({
        message: error instanceof Error ? error.message : 'unable to delete adjustment request',
      })
    }
  }

  async approve({ logger, auth, params, response, bouncer }: HttpContext) {
    logger.trace('Approving adjustment request', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.ADJUSTMENT_APPROVE)
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid adjustment ID', { params })
      return response.badRequest(validateId)
    }

    try {
      const approvedAdjustment = await this.adjustments.approveAdjustment(
        validateId.data,
        auth.user!.id
      )

      logger.info('successfully approved adjustment request', approvedAdjustment)
      return response.ok(approvedAdjustment)
    } catch (error) {
      logger.error('unable to approve adjustment request', error)
      return response.internalServerError({
        message: error instanceof Error ? error.message : 'unable to approve adjustment request',
      })
    }
  }

  async reject({ logger, auth, params, response, bouncer }: HttpContext) {
    logger.trace('Rejecting adjustment request', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.ADJUSTMENT_APPROVE)
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid adjustment ID', { params })
      return response.badRequest(validateId)
    }

    try {
      const rejectedAdjustment = await this.adjustments.rejectAdjustment(
        validateId.data,
        auth.user!.id
      )

      logger.info('successfully rejected adjustment request', rejectedAdjustment)
      return response.ok(rejectedAdjustment)
    } catch (error) {
      logger.error('unable to reject adjustment request', error)
      return response.internalServerError({
        message: error instanceof Error ? error.message : 'unable to reject adjustment request',
      })
    }
  }

  async uploadAttachment({ logger, request, response, auth, bouncer }: HttpContext) {
    logger.trace('Adjustments uploadAttachment called')
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.ADJUSTMENT_CREATE)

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
        resourceType: FileResourceType.ADJUSTMENT,
        resourceId: null,
        uploadedBy: auth.user!.id,
        folder: 'adjustments',
      })
      return response.created({ url: uploadedFile.url, fileId: uploadedFile.id })
    } catch (error) {
      logger.error('Failed to upload file attachment', { error })
      return response.internalServerError({ message: 'Unable to upload file attachment' })
    }
  }
}
