import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import logger from '@adonisjs/core/services/logger'
import { GuestCustomersService } from '#services/guest_customers_service'
import {
  GuestCustomerCreateRequestSchema,
  GuestCustomerUpdateRequestSchema,
  GuestCustomerIndexRequestSchema,
  UuidSchema,
} from '@pentacore/validators'

@inject()
export default class GuestCustomersController {
  constructor(protected guestCustomers: GuestCustomersService) {}

  async index({ request, response }: HttpContext) {
    logger.info('GuestCustomersController index called', { query: request.qs() })
    const validateRequest = GuestCustomerIndexRequestSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      logger.error('Invalid parameters for GuestCustomersController index', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const result = await this.guestCustomers.index(validateRequest.data)
    logger.info('GuestCustomersController index succeeded')
    return response.ok({ data: result })
  }

  async store({ request, response }: HttpContext) {
    logger.info('GuestCustomersController store called', { body: request.body() })
    const validateRequest = GuestCustomerCreateRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.error('Invalid parameters for GuestCustomersController store', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const guestCustomer = await this.guestCustomers.store(validateRequest.data)
    logger.info('GuestCustomersController store succeeded', { guestCustomerId: guestCustomer.id })
    return response.created({ data: guestCustomer })
  }

  async show({ params, response }: HttpContext) {
    logger.info('GuestCustomersController show called', { params })
    const validateId = UuidSchema.safeParse(params)

    if (!validateId.success) {
      return response.badRequest(validateId.error)
    }

    const guestCustomer = await this.guestCustomers.show(validateId.data.id)
    logger.info('GuestCustomersController show succeeded', { guestCustomerId: guestCustomer.id })
    return response.ok({ data: guestCustomer })
  }

  async update({ params, request, response }: HttpContext) {
    logger.info('GuestCustomersController update called', { params, body: request.body() })
    const validateId = UuidSchema.safeParse(params)
    const validateRequest = GuestCustomerUpdateRequestSchema.safeParse(request.body())

    if (!validateId.success || !validateRequest.success) {
      return response.badRequest({
        idError: !validateId.success ? validateId.error : null,
        bodyError: !validateRequest.success ? validateRequest.error : null,
      })
    }

    const guestCustomer = await this.guestCustomers.update(validateId.data.id, validateRequest.data)
    logger.info('GuestCustomersController update succeeded', { guestCustomerId: guestCustomer.id })
    return response.ok({ data: guestCustomer })
  }

  async destroy({ params, response }: HttpContext) {
    logger.info('GuestCustomersController destroy called', { params })
    const validateId = UuidSchema.safeParse(params)

    if (!validateId.success) {
      return response.badRequest(validateId.error)
    }

    await this.guestCustomers.destroy(validateId.data.id)
    logger.info('GuestCustomersController destroy succeeded', {
      guestCustomerId: validateId.data.id,
    })
    return response.noContent()
  }
}
