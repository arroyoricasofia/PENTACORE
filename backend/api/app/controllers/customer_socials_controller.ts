import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { CustomerSocialsService } from '#services/customer_socials_service'
import {
  CustomerSocialCreateRequestSchema,
  CustomerSocialUpdateRequestSchema,
} from '@pentacore/validators'
import { z } from 'zod'

const IdSchema = z.object({ id: z.coerce.number().positive() })

@inject()
export default class CustomerSocialsController {
  constructor(protected customerSocials: CustomerSocialsService) {}

  async store({ logger, request, response, auth }: HttpContext) {
    logger.trace('CustomerSocialsController store called', { body: request.body() })
    const validateRequest = CustomerSocialCreateRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn(
        'Invalid parameters for CustomerSocialsController store',
        validateRequest.error.message
      )
      return response.badRequest(validateRequest.error.message)
    }

    const userId = auth.user?.id
    if (!userId) {
      return response.unauthorized({ message: 'User context is missing' })
    }

    const social = await this.customerSocials.createSocial(userId, validateRequest.data)
    return response.created(social)
  }

  async storeForCustomer({ logger, request, response, params }: HttpContext) {
    logger.trace('CustomerSocialsController storeForCustomer called', { body: request.body() })
    const validateId = z.uuid().safeParse(params.customer_id)
    const validateRequest = CustomerSocialCreateRequestSchema.safeParse(request.body())

    if (!validateId.success) {
      logger.warn(
        'Invalid customer ID for CustomerSocialsController storeForCustomer',
        validateId.error.message
      )
      return response.badRequest(validateId.error.message)
    }

    if (!validateRequest.success) {
      logger.warn(
        'Invalid parameters for CustomerSocialsController storeForCustomer',
        validateRequest.error.message
      )
      return response.badRequest(validateRequest.error.message)
    }

    const social = await this.customerSocials.createSocial(validateId.data, validateRequest.data)
    return response.created(social)
  }

  async update({ logger, params, request, response }: HttpContext) {
    logger.trace('CustomerSocialsController update called', { params, body: request.body() })
    const validateId = IdSchema.safeParse(params)
    const validateRequest = CustomerSocialUpdateRequestSchema.safeParse(request.body())

    if (!validateId.success || !validateRequest.success) {
      return response.badRequest({
        idError: !validateId.success ? validateId.error : null,
        bodyError: !validateRequest.success ? validateRequest.error : null,
      })
    }

    const social = await this.customerSocials.updateSocial(validateId.data.id, validateRequest.data)
    logger.info('CustomerSocialsController update succeeded', { socialId: social.id })
    return response.ok({ data: social })
  }

  async destroy({ logger, params, response }: HttpContext) {
    logger.trace('CustomerSocialsController destroy called', { params })
    const validateId = IdSchema.safeParse(params)

    if (!validateId.success) {
      return response.badRequest(validateId.error)
    }

    await this.customerSocials.deleteSocial(validateId.data.id)
    logger.info('CustomerSocialsController destroy succeeded', { socialId: validateId.data.id })
    return response.noContent()
  }
}
