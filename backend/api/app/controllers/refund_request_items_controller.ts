import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { RefundRequestItemsService } from '#services/refund_request_items_service'
import {
  RefundRequestItemCreateSchema,
  RefundRequestItemUpdateSchema,
  RefundRequestItemParamsSchema,
} from '@pentacore/validators'

@inject()
export default class RefundRequestItemsController {
  constructor(protected service: RefundRequestItemsService) {}

  async store({ logger, params, request, response }: HttpContext) {
    logger.trace('RefundRequestItemsController store called', { params, body: request.body() })
    const validateParams = RefundRequestItemParamsSchema.safeParse(params)
    const validateRequest = RefundRequestItemCreateSchema.safeParse(request.body())

    if (!validateParams.success || !validateRequest.success) {
      return response.badRequest({
        paramsError: !validateParams.success ? validateParams.error : null,
        bodyError: !validateRequest.success ? validateRequest.error : null,
      })
    }

    const item = await this.service.store(
      validateParams.data.refund_request_id,
      validateRequest.data
    )
    return response.created({ data: item })
  }

  async update({ logger, params, request, response }: HttpContext) {
    logger.trace('RefundRequestItemsController update called', { params, body: request.body() })
    const validateParams = RefundRequestItemParamsSchema.safeParse(params)
    const validateRequest = RefundRequestItemUpdateSchema.safeParse(request.body())

    if (!validateParams.success || !validateRequest.success || !validateParams.data.id) {
      return response.badRequest({
        paramsError: !validateParams.success ? validateParams.error : null,
        bodyError: !validateRequest.success ? validateRequest.error : null,
      })
    }

    const item = await this.service.update(
      validateParams.data.refund_request_id,
      validateParams.data.id,
      validateRequest.data
    )
    return response.ok({ data: item })
  }

  async destroy({ logger, params, response }: HttpContext) {
    logger.trace('RefundRequestItemsController destroy called', { params })
    const validateParams = RefundRequestItemParamsSchema.safeParse(params)

    if (!validateParams.success || !validateParams.data.id) {
      return response.badRequest(validateParams.error)
    }

    await this.service.destroy(validateParams.data.refund_request_id, validateParams.data.id)
    return response.noContent()
  }
}
