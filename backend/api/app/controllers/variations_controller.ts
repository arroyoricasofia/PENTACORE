import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import VariationsService from '#services/variations_service'
import { z } from 'zod'
import {
  VariationCreateRequestSchema,
  VariationSetPriceRequestSchema,
  VariationUpdateRequestSchema,
  WarehouseAvailabilityRequestSchema,
} from '@pentacore/validators'
import { parseError } from '#helpers/error_narrowing'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class VariationsController {
  constructor(protected variations: VariationsService) {}

  async index({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PRODUCT_READ)
    logger.trace('Fetching variations for product with ID: %d', params.product_id)
    const validateProductId = z.coerce.number().int().min(1).safeParse(params.product_id)

    if (!validateProductId.success) {
      logger.warn('Invalid product ID: %o', validateProductId.error)
      return response.badRequest(validateProductId.error)
    }

    try {
      const variations = await this.variations.getVariations(validateProductId.data)
      return response.ok({ data: variations })
    } catch (error) {
      const parsedError = parseError(error)
      logger.error('Error in VariationsController.index', error)
      return response
        .status(parsedError.status || 500)
        .send({ message: parsedError.message || 'Failed to fetch variations' })
    }
  }

  async show({ logger, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PRODUCT_READ)
    logger.trace('Grabbing variation with ID: %d', params.id, request.body())
    const validateProductId = z.coerce.number().int().min(1).safeParse(params.product_id)
    const validateId = z.coerce.number().int().min(1).safeParse(params.id)
    const validateIncludeDeleted = z.coerce
      .boolean()
      .safeParse(request.input('include_deleted', false))

    if (!validateProductId.success) {
      logger.warn('Invalid product ID: %o', validateProductId.error)
      return response.badRequest(validateProductId.error)
    }

    if (!validateId.success) {
      logger.warn('Invalid variation ID: %o', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateIncludeDeleted.success) {
      logger.warn('Invalid include_deleted value: %o', validateIncludeDeleted.error)
      return response.badRequest(validateIncludeDeleted.error)
    }

    try {
      const variation = await this.variations.getVariation(
        validateProductId.data,
        validateId.data,
        validateIncludeDeleted.data
      )

      return response.ok({ data: variation })
    } catch (error) {
      const parsedError = parseError(error)
      logger.error('Error in VariationsController.show', error)
      return response
        .status(parsedError.status || 500)
        .send({ message: parsedError.message || 'Failed to fetch variation' })
    }
  }

  async store({ logger, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PRODUCT_UPDATE)
    logger.trace('Grabbing variation with ID: %d', params.id, request.body())
    const validateProductId = z.coerce.number().int().min(1).safeParse(params.product_id)
    const validateRequest = VariationCreateRequestSchema.safeParse(request.body())

    if (!validateProductId.success) {
      logger.warn('Invalid product ID: %o', validateProductId.error)
      return response.badRequest(validateProductId.error)
    }

    if (!validateRequest.success) {
      logger.warn('Invalid request body: %o', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    try {
      const variation = await this.variations.createVariation(
        validateProductId.data,
        validateRequest.data
      )
      return response.created({ data: variation })
    } catch (error) {
      const parsedError = parseError(error)
      logger.error('Error in VariationsController.store', error)
      if (parsedError.code === '23505') {
        return response
          .status(409)
          .send({ message: 'A variation with this name or SKU already exists.' })
      }
      return response
        .status(parsedError.status || 500)
        .send({ message: parsedError.message || 'Failed to create variation' })
    }
  }

  async update({ logger, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PRODUCT_UPDATE)
    logger.trace('Updating variation with ID: %d', params.id, request.body())
    const validateProductId = z.coerce.number().int().min(1).safeParse(params.product_id)
    const validateId = z.coerce.number().int().min(1).safeParse(params.id)
    const validateRequest = VariationUpdateRequestSchema.safeParse(request.body())

    if (!validateProductId.success) {
      logger.warn('Invalid product ID: %o', validateProductId.error)
      return response.badRequest(validateProductId.error)
    }

    if (!validateId.success) {
      logger.warn('Invalid variation ID: %o', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      return response.badRequest(validateRequest.error)
    }

    try {
      const variation = await this.variations.updateVariation(
        validateProductId.data,
        validateId.data,
        validateRequest.data
      )
      return response.ok({ data: variation })
    } catch (error) {
      const parsedError = parseError(error)
      logger.error('Error in VariationsController.update', error)
      if (parsedError.code === '23505') {
        return response
          .status(409)
          .send({ message: 'A variation with this name or SKU already exists.' })
      }
      return response
        .status(parsedError.status || 500)
        .send({ message: parsedError.message || 'Failed to update variation' })
    }
  }

  async destroy({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PRODUCT_DELETE)
    logger.trace('Deleting variation with ID: %d', params.id)
    const validateProductId = z.coerce.number().int().min(1).safeParse(params.product_id)
    const validateId = z.coerce.number().int().min(1).safeParse(params.id)

    if (!validateProductId.success) {
      logger.warn('Invalid product ID: %o', validateProductId.error)
      return response.badRequest(validateProductId.error)
    }

    if (!validateId.success) {
      logger.warn('Invalid variation ID: %o', validateId.error)
      return response.badRequest(validateId.error)
    }

    try {
      await this.variations.deleteVariation(validateProductId.data, validateId.data)
      return response.noContent()
    } catch (error) {
      const parsedError = parseError(error)
      logger.error('Error in VariationsController.destroy', error)
      return response
        .status(parsedError.status || 500)
        .send({ message: parsedError.message || 'Failed to delete variation' })
    }
  }

  async restore({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PRODUCT_UPDATE)
    logger.trace('Restoring variation with ID: %d', params.id)
    const validateProductId = z.coerce.number().int().min(1).safeParse(params.product_id)
    const validateId = z.coerce.number().int().min(1).safeParse(params.id)

    if (!validateProductId.success) {
      logger.warn('Invalid product ID: %o', validateProductId.error)
      return response.badRequest(validateProductId.error)
    }

    if (!validateId.success) {
      logger.warn('Invalid variation ID: %o', validateId.error)
      return response.badRequest(validateId.error)
    }

    try {
      await this.variations.restoreVariation(validateProductId.data, validateId.data)
      return response.ok({ message: 'Variation restored successfully' })
    } catch (error) {
      const parsedError = parseError(error)
      logger.error('Error in VariationsController.restore', error)
      return response
        .status(parsedError.status || 500)
        .send({ message: parsedError.message || 'Failed to restore variation' })
    }
  }

  async setImage({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PRODUCT_UPDATE)
    logger.trace('Setting image for variation with ID: %d', params.id)
    const validateProductId = z.coerce.number().int().min(1).safeParse(params.product_id)
    const validateVariationId = z.coerce.number().int().min(1).safeParse(params.id)
    const validateImageId = z.coerce.number().int().min(1).safeParse(params.image_id)

    if (!validateProductId.success) {
      logger.warn('Invalid product ID: %o', validateProductId.error)
      return response.badRequest(validateProductId.error)
    }

    if (!validateVariationId.success) {
      logger.warn('Invalid variation ID: %o', validateVariationId.error)
      return response.badRequest(validateVariationId.error)
    }

    if (!validateImageId.success) {
      logger.warn('Invalid image ID: %o', validateImageId.error)
      return response.badRequest(validateImageId.error)
    }

    try {
      await this.variations.setImage(
        validateProductId.data,
        validateVariationId.data,
        validateImageId.data
      )
      return response.ok({ message: 'Variation image updated successfully' })
    } catch (error) {
      const parsedError = parseError(error)
      logger.error('Error in VariationsController.setImage', error)
      return response
        .status(parsedError.status || 500)
        .send({ message: parsedError.message || 'Failed to set variation image' })
    }
  }

  async removeImage({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PRODUCT_UPDATE)
    logger.trace('Removing image for variation with ID: %d', params.id)
    const validateProductId = z.coerce.number().int().min(1).safeParse(params.product_id)
    const validateVariationId = z.coerce.number().int().min(1).safeParse(params.id)

    if (!validateProductId.success) {
      logger.warn('Invalid product ID: %o', validateProductId.error)
      return response.badRequest(validateProductId.error)
    }

    if (!validateVariationId.success) {
      logger.warn('Invalid variation ID: %o', validateVariationId.error)
      return response.badRequest(validateVariationId.error)
    }

    try {
      await this.variations.removeImage(validateProductId.data, validateVariationId.data)
      return response.ok({ message: 'Variation image removed successfully' })
    } catch (error) {
      const parsedError = parseError(error)
      logger.error('Error in VariationsController.removeImage', error)
      return response
        .status(parsedError.status || 500)
        .send({ message: parsedError.message || 'Failed to remove variation image' })
    }
  }

  async setPrice({ logger, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PRODUCT_UPDATE)
    logger.trace('Setting price for variation with ID: %d', params.id, request.body())
    const validateProductId = z.coerce.number().int().min(1).safeParse(params.product_id)
    const validateId = z.coerce.number().int().min(1).safeParse(params.id)
    const validateRequest = VariationSetPriceRequestSchema.safeParse(request.body())

    if (!validateProductId.success) {
      logger.warn('Invalid product ID: %o', validateProductId.error)
      return response.badRequest(validateProductId.error)
    }

    if (!validateId.success) {
      logger.warn('Invalid variation ID: %o', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.warn('Invalid request body: %o', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    try {
      const variation = await this.variations.setPrice(
        validateProductId.data,
        validateId.data,
        validateRequest.data
      )
      return response.ok({ data: variation })
    } catch (error) {
      const parsedError = parseError(error)
      logger.error('Error in VariationsController.setPrice', error)
      return response
        .status(parsedError.status || 500)
        .send({ message: parsedError.message || 'Failed to set variation price' })
    }
  }

  async toggleAvailability({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PRODUCT_UPDATE)
    logger.trace('Toggling availability for variation with ID: %d', params.id)
    const validateProductId = z.coerce.number().int().min(1).safeParse(params.product_id)
    const validateId = z.coerce.number().int().min(1).safeParse(params.id)

    if (!validateProductId.success) {
      logger.warn('Invalid product ID: %o', validateProductId.error)
      return response.badRequest(validateProductId.error)
    }

    if (!validateId.success) {
      logger.warn('Invalid variation ID: %o', validateId.error)
      return response.badRequest(validateId.error)
    }

    try {
      const variation = await this.variations.toggleAvailability(
        validateProductId.data,
        validateId.data
      )
      return response.ok({ data: variation })
    } catch (error) {
      const parsedError = parseError(error)
      logger.error('Error in VariationsController.toggleAvailability', error)
      return response
        .status(parsedError.status || 500)
        .send({ message: parsedError.message || 'Failed to toggle variation availability' })
    }
  }

  async getStocks({ logger, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.INVENTORY_READ)
    logger.trace('Fetching stocks for variations via query params')
    const validateRequest = z
      .object({
        ids: z
          .preprocess((val) => (Array.isArray(val) ? val.join(',') : val), z.string())
          .transform((val) =>
            val
              .split(',')
              .map((v) => Number.parseInt(v, 10))
              .filter((v) => !Number.isNaN(v))
          ),
        include_inactive: z.coerce.boolean().optional(),
      })
      .safeParse(request.qs())

    if (!validateRequest.success) {
      logger.warn('Invalid variation IDs provided', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const variations = await this.variations.getStocks(
      validateRequest.data.ids,
      validateRequest.data.include_inactive
    )
    return response.ok({ data: variations })
  }

  async pickupAvailability({ logger, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PRODUCT_READ)
    logger.trace('Checking pickup availability')
    const validateRequest = WarehouseAvailabilityRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Invalid request body for pickupAvailability', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const data = await this.variations.getPickupAvailability(validateRequest.data.items)
    return response.ok({ data })
  }
}
