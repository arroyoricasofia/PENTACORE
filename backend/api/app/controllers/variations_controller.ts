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
import logger from '@adonisjs/core/services/logger'

@inject()
export default class VariationsController {
  constructor(protected variations: VariationsService) {}

  async index({ params, response }: HttpContext) {
    logger.info('Fetching variations for product with ID: %d', params.product_id)
    const validateProductId = z.coerce.number().int().min(1).safeParse(params.product_id)

    if (!validateProductId.success) {
      logger.error('Invalid product ID: %o', validateProductId.error)
      return response.badRequest(validateProductId.error)
    }

    const variations = await this.variations.getVariations(validateProductId.data)
    return response.ok({ data: variations })
  }

  async show({ params, request, response }: HttpContext) {
    logger.info('Grabbing variation with ID: %d', params.id, request.body())
    const validateProductId = z.coerce.number().int().min(1).safeParse(params.product_id)
    const validateId = z.coerce.number().int().min(1).safeParse(params.id)
    const validateIncludeDeleted = z.coerce
      .boolean()
      .safeParse(request.input('include_deleted', false))

    if (!validateProductId.success) {
      logger.error('Invalid product ID: %o', validateProductId.error)
      return response.badRequest(validateProductId.error)
    }

    if (!validateId.success) {
      logger.error('Invalid variation ID: %o', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateIncludeDeleted.success) {
      logger.error('Invalid include_deleted value: %o', validateIncludeDeleted.error)
      return response.badRequest(validateIncludeDeleted.error)
    }

    const variation = await this.variations.getVariation(
      validateProductId.data,
      validateId.data,
      validateIncludeDeleted.data
    )

    return response.ok({ data: variation })
  }

  async store({ params, request, response }: HttpContext) {
    logger.info('Grabbing variation with ID: %d', params.id, request.body())
    const validateProductId = z.coerce.number().int().min(1).safeParse(params.product_id)
    const validateRequest = VariationCreateRequestSchema.safeParse(request.body())

    if (!validateProductId.success) {
      logger.error('Invalid product ID: %o', validateProductId.error)
      return response.badRequest(validateProductId.error)
    }

    if (!validateRequest.success) {
      logger.error('Invalid request body: %o', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const variation = await this.variations.createVariation(
      validateProductId.data,
      validateRequest.data
    )
    return response.created({ data: variation })
  }

  async update({ params, request, response }: HttpContext) {
    logger.info('Updating variation with ID: %d', params.id, request.body())
    const validateProductId = z.coerce.number().int().min(1).safeParse(params.product_id)
    const validateId = z.coerce.number().int().min(1).safeParse(params.id)
    const validateRequest = VariationUpdateRequestSchema.safeParse(request.body())

    if (!validateProductId.success) {
      logger.error('Invalid product ID: %o', validateProductId.error)
      return response.badRequest(validateProductId.error)
    }

    if (!validateId.success) {
      logger.error('Invalid variation ID: %o', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      return response.badRequest(validateRequest.error)
    }

    const variation = await this.variations.updateVariation(
      validateProductId.data,
      validateId.data,
      validateRequest.data
    )
    return response.ok({ data: variation })
  }

  async destroy({ params, response }: HttpContext) {
    logger.info('Deleting variation with ID: %d', params.id)
    const validateProductId = z.coerce.number().int().min(1).safeParse(params.product_id)
    const validateId = z.coerce.number().int().min(1).safeParse(params.id)

    if (!validateProductId.success) {
      logger.error('Invalid product ID: %o', validateProductId.error)
      return response.badRequest(validateProductId.error)
    }

    if (!validateId.success) {
      logger.error('Invalid variation ID: %o', validateId.error)
      return response.badRequest(validateId.error)
    }

    await this.variations.deleteVariation(validateProductId.data, validateId.data)
    return response.noContent()
  }

  async restore({ params, response }: HttpContext) {
    logger.info('Restoring variation with ID: %d', params.id)
    const validateProductId = z.coerce.number().int().min(1).safeParse(params.product_id)
    const validateId = z.coerce.number().int().min(1).safeParse(params.id)

    if (!validateProductId.success) {
      logger.error('Invalid product ID: %o', validateProductId.error)
      return response.badRequest(validateProductId.error)
    }

    if (!validateId.success) {
      logger.error('Invalid variation ID: %o', validateId.error)
      return response.badRequest(validateId.error)
    }

    await this.variations.restoreVariation(validateProductId.data, validateId.data)
    return response.ok({ message: 'Variation restored successfully' })
  }

  async setImage({ params, response }: HttpContext) {
    logger.info('Setting image for variation with ID: %d', params.id)
    const validateProductId = z.coerce.number().int().min(1).safeParse(params.product_id)
    const validateVariationId = z.coerce.number().int().min(1).safeParse(params.id)
    const validateImageId = z.coerce.number().int().min(1).safeParse(params.image_id)

    if (!validateProductId.success) {
      logger.error('Invalid product ID: %o', validateProductId.error)
      return response.badRequest(validateProductId.error)
    }

    if (!validateVariationId.success) {
      logger.error('Invalid variation ID: %o', validateVariationId.error)
      return response.badRequest(validateVariationId.error)
    }

    if (!validateImageId.success) {
      logger.error('Invalid image ID: %o', validateImageId.error)
      return response.badRequest(validateImageId.error)
    }

    await this.variations.setImage(
      validateProductId.data,
      validateVariationId.data,
      validateImageId.data
    )
    return response.ok({ message: 'Variation image updated successfully' })
  }

  async removeImage({ params, response }: HttpContext) {
    logger.info('Removing image for variation with ID: %d', params.id)
    const validateProductId = z.coerce.number().int().min(1).safeParse(params.product_id)
    const validateVariationId = z.coerce.number().int().min(1).safeParse(params.id)

    if (!validateProductId.success) {
      logger.error('Invalid product ID: %o', validateProductId.error)
      return response.badRequest(validateProductId.error)
    }

    if (!validateVariationId.success) {
      logger.error('Invalid variation ID: %o', validateVariationId.error)
      return response.badRequest(validateVariationId.error)
    }

    await this.variations.removeImage(validateProductId.data, validateVariationId.data)
    return response.ok({ message: 'Variation image removed successfully' })
  }

  async setPrice({ params, request, response }: HttpContext) {
    logger.info('Setting price for variation with ID: %d', params.id, request.body())
    const validateProductId = z.coerce.number().int().min(1).safeParse(params.product_id)
    const validateId = z.coerce.number().int().min(1).safeParse(params.id)
    const validateRequest = VariationSetPriceRequestSchema.safeParse(request.body())

    if (!validateProductId.success) {
      logger.error('Invalid product ID: %o', validateProductId.error)
      return response.badRequest(validateProductId.error)
    }

    if (!validateId.success) {
      logger.error('Invalid variation ID: %o', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.error('Invalid request body: %o', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const variation = await this.variations.setPrice(
      validateProductId.data,
      validateId.data,
      validateRequest.data
    )
    return response.ok({ data: variation })
  }

  async toggleAvailability({ params, response }: HttpContext) {
    logger.info('Toggling availability for variation with ID: %d', params.id)
    const validateProductId = z.coerce.number().int().min(1).safeParse(params.product_id)
    const validateId = z.coerce.number().int().min(1).safeParse(params.id)

    if (!validateProductId.success) {
      logger.error('Invalid product ID: %o', validateProductId.error)
      return response.badRequest(validateProductId.error)
    }

    if (!validateId.success) {
      logger.error('Invalid variation ID: %o', validateId.error)
      return response.badRequest(validateId.error)
    }

    const variation = await this.variations.toggleAvailability(
      validateProductId.data,
      validateId.data
    )
    return response.ok({ data: variation })
  }

  async getStocks({ request, response }: HttpContext) {
    logger.info('Fetching stocks for variations via query params')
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
      })
      .safeParse(request.qs())

    if (!validateRequest.success) {
      logger.error('Invalid variation IDs provided', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const variations = await this.variations.getStocks(validateRequest.data.ids)
    return response.ok({ data: variations })
  }

  async pickupAvailability({ request, response }: HttpContext) {
    logger.info('Checking pickup availability')
    const validateRequest = WarehouseAvailabilityRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.error('Invalid request body for pickupAvailability', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const data = await this.variations.getPickupAvailability(validateRequest.data.items)
    return response.ok({ data })
  }
}
