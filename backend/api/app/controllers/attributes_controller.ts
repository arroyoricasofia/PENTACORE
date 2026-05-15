import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import AttributesService from '#services/attributes_service'
import {
  AttributeCreateRequestSchema,
  VariationAttributeUpdateRequestSchema,
} from '@pentacore/validators'
import { z } from 'zod'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class AttributesController {
  constructor(protected attributes: AttributesService) {}

  async store({ logger, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.ATTRIBUTE_MANAGE)
    const validateRequest = AttributeCreateRequestSchema.safeParse(request.body())
    const validateId = z.coerce.number().positive().safeParse(params.category_id)

    if (!validateRequest.success) {
      logger.warn(validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    if (!validateId.success) {
      logger.warn(validateId.error.message)
      return response.badRequest(validateId.error.message)
    }
    logger.trace(validateRequest.data)

    const attribute = await this.attributes.createAttributes(validateId.data, validateRequest.data)
    return response.created({ attribute })
  }

  async update({ params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.ATTRIBUTE_MANAGE)
    const validateRequest = VariationAttributeUpdateRequestSchema.safeParse(request.body())
    const validateId = z.coerce.number().positive().safeParse(params.id)

    if (!validateRequest.success) {
      return response.badRequest(validateRequest.error.message)
    }

    if (!validateId.success) {
      return response.badRequest(validateId.error.message)
    }

    const attribute = await this.attributes.updateAttribute(validateId.data, validateRequest.data)
    return response.ok({ attribute })
  }

  async destroy({ params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.ATTRIBUTE_MANAGE)
    const validateId = z.coerce.number().safeParse(params.id)

    if (!validateId.success) {
      return response.badRequest(validateId.error.message)
    }

    await this.attributes.deleteAttribute(validateId.data)
    return response.noContent()
  }
}
