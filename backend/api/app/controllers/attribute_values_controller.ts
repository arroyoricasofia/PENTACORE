import type { HttpContext } from '@adonisjs/core/http'
import AttributeValuesService from '#services/attribute_values_service'
import { inject } from '@adonisjs/core'
import { z } from 'zod'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class AttributeValuesController {
  constructor(protected attributeValue: AttributeValuesService) {}

  async index({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.ATTRIBUTE_READ)
    logger.trace('Fetching attribute values for attribute_id: %s', params.attribute_id)
    const validateAttributeId = z.coerce.number().safeParse(params.attribute_id)

    if (!validateAttributeId.success) {
      logger.warn('Invalid attribute_id: %o', validateAttributeId.error.message)
      return response.badRequest(validateAttributeId.error.message)
    }

    const attributeValues = await this.attributeValue.getAttributeValuesByAttributeId(
      validateAttributeId.data
    )
    return response.ok({ attributeValues })
  }

  async store({ logger, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.ATTRIBUTE_MANAGE)
    logger.trace('Fetching attribute values for attribute_id: %s', params.attribute_id)
    const validateAttributeId = z.coerce.number().safeParse(params.attribute_id)
    const validateRequest = z.string().array().safeParse(request.body())

    if (!validateAttributeId.success) {
      logger.warn('Invalid attribute_id: %o', validateAttributeId.error.message)
      return response.badRequest(validateAttributeId.error.message)
    }

    if (!validateRequest.success) {
      logger.warn('Invalid request body: %o', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    const createdAttributeValues = await this.attributeValue.createAttributeValues(
      validateAttributeId.data,
      validateRequest.data
    )
    return response.created({ attributeValues: createdAttributeValues })
  }

  async update({ logger, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.ATTRIBUTE_MANAGE)
    logger.trace('Fetching attribute values for attribute_id: %s', params.attribute_id)
    const validateId = z.coerce.number().safeParse(params.id)
    const validateRequest = z.string().safeParse(request.body())

    if (!validateId.success) {
      logger.warn('Invalid id: %o', validateId.error.message)
      return response.badRequest(validateId.error.message)
    }

    if (!validateRequest.success) {
      logger.warn('Invalid request body: %o', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    const updatedAttributeValue = await this.attributeValue.updateAttributeValue(
      validateId.data,
      validateRequest.data
    )
    return response.ok({ attributeValue: updatedAttributeValue })
  }

  async destroy({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.ATTRIBUTE_MANAGE)
    logger.trace('Fetching attribute values for attribute_id: %s', params.attribute_id)
    const validateId = z.coerce.number().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid id: %o', validateId.error.message)
      return response.badRequest(validateId.error.message)
    }

    await this.attributeValue.removeAttributeValue(validateId.data)
    return response.noContent()
  }
}
