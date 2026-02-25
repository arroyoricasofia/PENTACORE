import type { HttpContext } from '@adonisjs/core/http'
import AttributeValuesService from '#services/attribute_values_service'
import { inject } from '@adonisjs/core'
import { z } from 'zod'
import logger from '@adonisjs/core/services/logger'

@inject()
export default class AttributeValuesController {
  constructor(protected attributeValue: AttributeValuesService) {}
  async index({ params, response }: HttpContext) {
    logger.info('Fetching attribute values for attribute_id: %s', params.attribute_id)
    const validateAttributeId = z.coerce.number().safeParse(params.attribute_id)

    if (!validateAttributeId.success) {
      logger.error('Invalid attribute_id: %o', validateAttributeId.error)
      return response.badRequest(validateAttributeId.error)
    }

    const attributeValues = await this.attributeValue.getAttributeValuesByAttributeId(
      validateAttributeId.data
    )
    return response.ok({ attributeValues })
  }

  async store({ params, request, response }: HttpContext) {
    logger.info('Fetching attribute values for attribute_id: %s', params.attribute_id)
    const validateAttributeId = z.coerce.number().safeParse(params.attribute_id)
    const validateRequest = z.string().array().safeParse(request.body())

    if (!validateAttributeId.success) {
      logger.error('Invalid attribute_id: %o', validateAttributeId.error)
      return response.badRequest(validateAttributeId.error)
    }

    if (!validateRequest.success) {
      logger.error('Invalid request body: %o', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const createdAttributeValues = await this.attributeValue.createAttributeValues(
      validateAttributeId.data,
      validateRequest.data
    )
    return response.created({ attributeValues: createdAttributeValues })
  }

  async update({ params, request, response }: HttpContext) {
    logger.info('Fetching attribute values for attribute_id: %s', params.attribute_id)
    const validateId = z.coerce.number().safeParse(params.id)
    const validateRequest = z.string().safeParse(request.body())

    if (!validateId.success) {
      logger.error('Invalid id: %o', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.error('Invalid request body: %o', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const updatedAttributeValue = await this.attributeValue.updateAttributeValue(
      validateId.data,
      validateRequest.data
    )
    return response.ok({ attributeValue: updatedAttributeValue })
  }

  async destroy({ params, response }: HttpContext) {
    logger.info('Fetching attribute values for attribute_id: %s', params.attribute_id)
    const validateId = z.coerce.number().safeParse(params.id)

    if (!validateId.success) {
      logger.error('Invalid id: %o', validateId.error)
      return response.badRequest(validateId.error)
    }

    await this.attributeValue.removeAttributeValue(validateId.data)
    return response.noContent()
  }
}
