import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { QuotationsService } from '#services/quotations_service'
import {
  QuotationCreateRequestSchema,
  QuotationUpdateRequestSchema,
  UuidSchema,
} from '@pentacore/validators'

@inject()
export default class QuotationsController {
  constructor(protected quotations: QuotationsService) {}

  async store({ logger, request, response }: HttpContext) {
    logger.trace('QuotationsController store called', { body: request.body() })
    const validateRequest = QuotationCreateRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Invalid parameters for QuotationsController store', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const order = await this.quotations.store(validateRequest.data)
    logger.trace('QuotationsController store succeeded', { orderId: order.id })
    return response.created({ data: order })
  }

  async update({ logger, params, request, response }: HttpContext) {
    logger.trace('QuotationsController update called', { params, body: request.body() })
    const validateId = UuidSchema.safeParse(params)
    const validateRequest = QuotationUpdateRequestSchema.safeParse(request.body())

    if (!validateId.success || !validateRequest.success) {
      return response.badRequest({
        idError: !validateId.success ? validateId.error : null,
        bodyError: !validateRequest.success ? validateRequest.error : null,
      })
    }

    const order = await this.quotations.update(validateId.data.id, validateRequest.data)
    logger.trace('QuotationsController update succeeded', { orderId: order.id })
    return response.ok({ data: order })
  }

  async destroy({ logger, params, response }: HttpContext) {
    logger.trace('QuotationsController destroy called', { params })
    const validateId = UuidSchema.safeParse(params)

    if (!validateId.success) {
      return response.badRequest(validateId.error)
    }

    await this.quotations.destroy(validateId.data.id)
    logger.trace('QuotationsController destroy succeeded', { quotationId: validateId.data.id })
    return response.noContent()
  }

  async confirm({ logger, params, response }: HttpContext) {
    logger.trace('QuotationsController confirm called', { params })
    const validateId = UuidSchema.safeParse(params)

    if (!validateId.success) {
      return response.badRequest(validateId.error)
    }

    const order = await this.quotations.confirm(validateId.data.id)
    logger.trace('QuotationsController confirm succeeded', { orderId: order.id })
    return response.ok({ data: order })
  }
}
