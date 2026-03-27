// import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import PhysicalCountReportItemService from '#services/physical_count_report_item_service'
import type { HttpContext } from '@adonisjs/core/http'
import logger from '@adonisjs/core/services/logger'
import { z } from 'zod'
import { UpdatePhysicalCountReportItemRequestSchema } from '@pentacore/validators'

@inject()
export default class PhysicalCountReportItemsController {
  constructor(protected PhysicalCountReportItems: PhysicalCountReportItemService) {}

  async update({ params, request, response }: HttpContext) {
    logger.info('Updating physical count report item with parameters', params)
    const validateReportId = z.uuid().safeParse(params.report_id)
    const validateVariationId = z.coerce.number().int().positive().safeParse(params.variation_id)
    const validateRequest = UpdatePhysicalCountReportItemRequestSchema.safeParse(request.body())

    if (!validateReportId.success) {
      logger.error('Invalid physical count report ID provided', validateReportId.error)
      return response.badRequest(validateReportId.error)
    }

    if (!validateVariationId.success) {
      logger.error('Invalid variation ID provided', validateVariationId.error)
      return response.badRequest(validateVariationId.error)
    }

    if (!validateRequest.success) {
      logger.error('Invalid update physical count report item request body', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    try {
      const updateResult = await this.PhysicalCountReportItems.updatePhysicalCountReportItem(
        validateReportId.data,
        validateVariationId.data,
        validateRequest.data
      )

      if (updateResult) {
        logger.info('Successfully updated physical count report item', {
          report: validateReportId.data,
          variation: validateVariationId.data,
        })
        return response.ok({ message: 'Physical count report item updated successfully' })
      } else {
        logger.warn('Failed to update physical count report item', {
          report: validateReportId.data,
          variation: validateVariationId.data,
        })
        return response.internalServerError({
          message: 'Failed to update physical count report item',
        })
      }
    } catch (error) {
      logger.error('Error updating physical count report item', {
        report: validateReportId.data,
        variation: validateVariationId.data,
        error: error instanceof Error ? error.message : String(error),
      })
      return response.internalServerError({
        message: 'An error occurred while updating the physical count report item',
      })
    }
  }
}
