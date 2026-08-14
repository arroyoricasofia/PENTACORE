import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { CustomerDiscountsService } from '#services/customer_discounts_service'
import { z } from 'zod'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class CustomerDiscountsController {
  constructor(protected customerDiscounts: CustomerDiscountsService) {}

  async update({ logger, params, request, response, auth, bouncer }: HttpContext) {
    logger.trace('CustomerDiscountsController update called', { params, body: request.body() })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.CUSTOMER_DISCOUNT_MANAGE)
    const validateId = z.uuid().safeParse(params.id)
    const validateRequest = z
      .object({
        discount: z.coerce.number().min(0).max(100),
      })
      .safeParse(request.body())

    if (!validateId.success) {
      logger.warn('Invalid user id: %o', validateId.error.message)
      return response.badRequest(validateId.error.message)
    }

    if (!validateRequest.success) {
      logger.warn('Invalid request body: %o', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    const updated = await this.customerDiscounts.updateDiscount(
      validateId.data,
      validateRequest.data.discount,
      auth.user,
      { logger, params, request, response, auth, bouncer } as unknown as HttpContext
    )

    logger.info('CustomerDiscountsController update succeeded', { userId: validateId.data })
    return response.ok({ data: updated })
  }

  async destroy({ logger, params, request, response, auth, bouncer }: HttpContext) {
    logger.trace('CustomerDiscountsController destroy called', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.CUSTOMER_DISCOUNT_MANAGE)
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid user id for customer discount destroy', validateId.error)
      return response.badRequest(validateId.error.message)
    }

    const updated = await this.customerDiscounts.clearDiscount(validateId.data, auth.user, {
      logger,
      params,
      request,
      response,
      auth,
      bouncer,
    } as unknown as HttpContext)

    logger.info('CustomerDiscountsController destroy succeeded', { userId: validateId.data })
    return response.ok({ data: updated })
  }
}
