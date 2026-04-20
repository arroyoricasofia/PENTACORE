import type { HttpContext } from '@adonisjs/core/http'
import logger from '@adonisjs/core/services/logger'
import { inject } from '@adonisjs/core'
import AdjustmentsService from '#services/adjustments_service'
import {
  AdjustmentCreateRequestSchema,
  AdjustmentIndexRequestSchema,
  AdjustmentUpdateInfoRequestSchema,
} from '@pentacore/validators'
import { z } from 'zod'

@inject()
export default class AdjustmentsController {
  constructor(protected adjustments: AdjustmentsService) {}

  async index({ request, response, auth }: HttpContext) {
    logger.info('Retrieving adjustments index', { request, response })
    const validateRequest = AdjustmentIndexRequestSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      logger.error('Invalid adjustment index request', { request, response })
      return response.badRequest(validateRequest.error)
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

  async store({ auth, request, response }: HttpContext) {
    logger.info('Creating new adjustment request', { request, response })
    const validateRequest = AdjustmentCreateRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.error('Invalid adjustment create request', { request, response })
      return response.badRequest(validateRequest.error)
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

  async show({ params, response }: HttpContext) {
    logger.info('Retrieving adjustments show', { params })
    const { id } = params

    const validateId = z.uuid().safeParse(id)

    if (!validateId.success) {
      logger.error('Invalid adjustment ID', { params })
      return response.badRequest(validateId)
    }

    try {
      const adjustmentDetails = await this.adjustments.getAdjustmentDetails(id)

      logger.info('successfully retrieved adjustment details', adjustmentDetails)
      return response.ok(adjustmentDetails)
    } catch (error) {
      logger.error('unable to retrieve adjustment details', error)
      return response.internalServerError({ message: 'unable to retrieve adjustment details' })
    }
  }

  async update({ params, request, response }: HttpContext) {
    logger.info('Updating adjustment information', { params })
    const validateId = z.uuid().safeParse(params.id)
    const validateRequest = AdjustmentUpdateInfoRequestSchema.safeParse(request.body())

    if (!validateId.success) {
      logger.error('Invalid adjustment ID', { params })
      return response.badRequest(validateId)
    }

    if (!validateRequest.success) {
      logger.error('Invalid adjustment update request', { params, request })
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

  async destroy({ params, response }: HttpContext) {
    logger.info('Deleting adjustment request', { params })
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.error('Invalid adjustment ID', { params })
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

  async approve({ auth, params, response }: HttpContext) {
    logger.info('Approving adjustment request', { params })
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.error('Invalid adjustment ID', { params })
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

  async reject({ auth, params, response }: HttpContext) {
    logger.info('Rejecting adjustment request', { params })
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.error('Invalid adjustment ID', { params })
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
}
