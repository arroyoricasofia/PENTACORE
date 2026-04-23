import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import AttributesService from '#services/attributes_service'
import {
  AttributeCreateRequestSchema,
  VariationAttributeUpdateRequestSchema,
} from '@pentacore/validators'
import { z } from 'zod'

@inject()
export default class AttributesController {
  constructor(protected attributes: AttributesService) {}
  async store({ logger, params, request, response }: HttpContext) {
    const validateRequest = AttributeCreateRequestSchema.safeParse(request.body())
    const validateId = z.coerce.number().positive().safeParse(params.category_id)

    if (!validateRequest.success) {
      logger.warn(validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    if (!validateId.success) {
      logger.warn(validateId.error)
      return response.badRequest(validateId.error)
    }
    logger.trace(validateRequest.data)

    const attribute = await this.attributes.createAttributes(validateId.data, validateRequest.data)
    return response.created({ attribute })
  }

  async update({ params, request, response }: HttpContext) {
    const validateRequest = VariationAttributeUpdateRequestSchema.safeParse(request.body())
    const validateId = z.coerce.number().positive().safeParse(params.id)

    if (!validateRequest.success) {
      return response.badRequest(validateRequest.error)
    }

    if (!validateId.success) {
      return response.badRequest(validateId.error)
    }

    const attribute = await this.attributes.updateAttribute(validateId.data, validateRequest.data)
    return response.ok({ attribute })
  }

  async destroy({ params, response }: HttpContext) {
    const validateId = z.coerce.number().safeParse(params.id)

    if (!validateId.success) {
      return response.badRequest(validateId.error)
    }

    await this.attributes.deleteAttribute(validateId.data)
    return response.noContent()
  }
}
