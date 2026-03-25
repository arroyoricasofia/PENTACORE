import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import logger from '@adonisjs/core/services/logger'
import { QuotationItemsService } from '#services/quotation_items_service'
import {
  QuotationItemCreateRequestSchema,
  QuotationItemUpdateRequestSchema,
  QuotationItemParamsSchema,
} from '@pentacore/validators'

@inject()
export default class QuotationItemsController {
  constructor(protected quotationItems: QuotationItemsService) {}

  async store({ params, request, response }: HttpContext) {
    logger.info('QuotationItemsController store called', { params, body: request.body() })
    const validateParams = QuotationItemParamsSchema.safeParse(params)
    const validateRequest = QuotationItemCreateRequestSchema.safeParse(request.body())

    if (!validateParams.success || !validateRequest.success) {
      return response.badRequest({
        paramsError: !validateParams.success ? validateParams.error : null,
        bodyError: !validateRequest.success ? validateRequest.error : null,
      })
    }

    const item = await this.quotationItems.store(
      validateParams.data.quotation_id,
      validateRequest.data
    )
    logger.info('QuotationItemsController store succeeded', { itemId: item.id })
    return response.created({ data: item })
  }

  async update({ params, request, response }: HttpContext) {
    logger.info('QuotationItemsController update called', { params, body: request.body() })
    const validateParams = QuotationItemParamsSchema.safeParse(params)
    const validateRequest = QuotationItemUpdateRequestSchema.safeParse(request.body())

    if (!validateParams.success || !validateRequest.success || !validateParams.data.id) {
      return response.badRequest({
        paramsError: !validateParams.success ? validateParams.error : null,
        bodyError: !validateRequest.success ? validateRequest.error : null,
      })
    }

    const item = await this.quotationItems.update(
      validateParams.data.quotation_id,
      validateParams.data.id,
      validateRequest.data
    )
    logger.info('QuotationItemsController update succeeded', { itemId: item.id })
    return response.ok({ data: item })
  }

  async destroy({ params, response }: HttpContext) {
    logger.info('QuotationItemsController destroy called', { params })
    const validateParams = QuotationItemParamsSchema.safeParse(params)

    if (!validateParams.success || !validateParams.data.id) {
      return response.badRequest(validateParams.error)
    }

    await this.quotationItems.destroy(validateParams.data.quotation_id, validateParams.data.id)
    logger.info('QuotationItemsController destroy succeeded', { itemId: validateParams.data.id })
    return response.noContent()
  }
}
