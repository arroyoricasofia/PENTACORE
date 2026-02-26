import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import VariationsService from '#services/variations_service'
import { z } from 'zod'
import { VariationCreateRequestSchema, VariationUpdateRequestSchema } from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import { randomUUID } from 'node:crypto'

@inject()
export default class VariationsController {
  constructor(protected variations: VariationsService) {}
  async show({ params, request, response }: HttpContext) {
    logger.info('Grabbing variation with ID: %d', params.id, request.body())
    const validateId = z.coerce.number().int().min(1).safeParse(params.id)
    const validateIncludeDeleted = z.coerce
      .boolean()
      .safeParse(request.input('include_deleted', false))

    if (!validateId.success) {
      logger.error('Invalid variation ID: %o', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateIncludeDeleted.success) {
      logger.error('Invalid include_deleted value: %o', validateIncludeDeleted.error)
      return response.badRequest(validateIncludeDeleted.error)
    }

    const variation = await this.variations.getVariation(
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

    let imageUrl

    if (request.file) {
      const image = request.file('image', {
        size: '4mb',
        extnames: ['jpg', 'png', 'jpeg'],
      })

      if (!image || !image.isValid) {
        return response.badRequest({ errors: image ? image.errors : 'Image file is required' })
      }

      const fileName = `${randomUUID()}.${image.extname}`
      await image.moveToDisk(`uploads/products/${fileName}`)

      imageUrl = `uploads/products/${fileName}`
    }

    const variation = await this.variations.createVariation(
      validateProductId.data,
      validateRequest.data,
      imageUrl
    )
    return response.created({ data: variation })
  }

  async update({ params, request, response }: HttpContext) {
    logger.info('Updating variation with ID: %d', params.id, request.body())
    const validateId = z.coerce.number().int().min(1).safeParse(params.id)
    const validateRequest = VariationUpdateRequestSchema.safeParse(request.body())

    if (!validateId.success) {
      logger.error('Invalid variation ID: %o', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      return response.badRequest(validateRequest.error)
    }

    let imageUrl

    if (request.file) {
      const image = request.file('image', {
        size: '4mb',
        extnames: ['jpg', 'png', 'jpeg'],
      })

      if (!image || !image.isValid) {
        logger.error('Invalid image file: %o', image ? image.errors : 'No image provided')
        return response.badRequest({ errors: image ? image.errors : 'Image file is required' })
      }

      const fileName = `${randomUUID()}.${image.extname}`
      await image.moveToDisk(`uploads/products/${fileName}`)

      imageUrl = `uploads/products/${fileName}`
    }

    const variation = await this.variations.updateVariation(
      validateId.data,
      validateRequest.data,
      imageUrl
    )
    return response.ok({ data: variation })
  }

  async destroy({ params, response }: HttpContext) {
    logger.info('Deleting variation with ID: %d', params.id)
    const validateId = z.coerce.number().int().min(1).safeParse(params.id)

    if (!validateId.success) {
      logger.error('Invalid variation ID: %o', validateId.error)
      return response.badRequest(validateId.error)
    }

    await this.variations.deleteVariation(validateId.data)
    return response.noContent()
  }

  async restore({ params, response }: HttpContext) {
    logger.info('Restoring variation with ID: %d', params.id)
    const validateId = z.coerce.number().int().min(1).safeParse(params.id)

    if (!validateId.success) {
      logger.error('Invalid variation ID: %o', validateId.error)
      return response.badRequest(validateId.error)
    }

    await this.variations.restoreVariation(validateId.data)
    return response.ok({ message: 'Variation restored successfully' })
  }
}
