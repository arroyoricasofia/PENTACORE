import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { QuotationItemsService } from '#services/quotation_items_service'
import {
  QuotationItemCreateRequestSchema,
  QuotationItemUpdateRequestSchema,
  QuotationItemParamsSchema,
} from '@pentacore/validators'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class QuotationItemsController {
  constructor(protected quotationItems: QuotationItemsService) {}

  async store({ logger, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.QUOTATION_MANAGE)
    logger.trace('QuotationItemsController store called', { params, body: request.body() })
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
    logger.trace('QuotationItemsController store succeeded', { itemId: item.id })
    return response.created({ data: item })
  }

  async update({ logger, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.QUOTATION_MANAGE)
    logger.trace('QuotationItemsController update called', { params, body: request.body() })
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
    logger.trace('QuotationItemsController update succeeded', { itemId: item.id })
    return response.ok({ data: item })
  }

  async destroy({ logger, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.QUOTATION_MANAGE)
    logger.trace('QuotationItemsController destroy called', { params })
    const validateParams = QuotationItemParamsSchema.safeParse(params)

    if (!validateParams.success || !validateParams.data.id) {
      return response.badRequest(validateParams.error)
    }

    await this.quotationItems.destroy(validateParams.data.quotation_id, validateParams.data.id)
    logger.trace('QuotationItemsController destroy succeeded', { itemId: validateParams.data.id })
    return response.noContent()
  }
}
