// import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import PhysicalCountReportItemService from '#services/physical_count_report_item_service'
import type { HttpContext } from '@adonisjs/core/http'
import { z } from 'zod'
import { UpdatePhysicalCountReportItemRequestSchema } from '@pentacore/validators'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class PhysicalCountReportItemsController {
  constructor(protected PhysicalCountReportItems: PhysicalCountReportItemService) {}

  async update({ logger, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.INVENTORY_UPDATE)
    logger.trace('Updating physical count report item with parameters', params)
    const validateReportId = z.uuid().safeParse(params.report_id)
    const validateVariationId = z.coerce.number().int().positive().safeParse(params.variation_id)
    const validateRequest = UpdatePhysicalCountReportItemRequestSchema.safeParse(request.body())

    if (!validateReportId.success) {
      logger.warn('Invalid physical count report ID provided', validateReportId.error)
      return response.badRequest(validateReportId.error)
    }

    if (!validateVariationId.success) {
      logger.warn('Invalid variation ID provided', validateVariationId.error)
      return response.badRequest(validateVariationId.error)
    }

    if (!validateRequest.success) {
      logger.warn(
        'Invalid update physical count report item request body',
        validateRequest.error.message
      )
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const updateResult = await this.PhysicalCountReportItems.updatePhysicalCountReportItem(
        validateReportId.data,
        validateVariationId.data,
        validateRequest.data
      )

      if (updateResult) {
        logger.trace('Successfully updated physical count report item', {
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
