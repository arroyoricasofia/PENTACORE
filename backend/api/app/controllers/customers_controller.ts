import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import logger from '@adonisjs/core/services/logger'
import { CustomersService } from '#services/customers_service'
import {
  CustomerIndexRequestSchema,
  UpdateCustomerRequestSchema,
  UuidSchema,
  AddressDtoSchema,
  AddressUpdateRequestSchema,
} from '@pentacore/validators'
import { z } from 'zod'

const CustomerAddressParamsSchema = z.object({
  id: z.string().uuid(),
  address_id: z.string().uuid(),
})

@inject()
export default class CustomersController {
  constructor(protected customers: CustomersService) {}

  async index({ request, response }: HttpContext) {
    logger.info('CustomersController index called', { query: request.qs() })
    const validateParams = CustomerIndexRequestSchema.safeParse(request.qs())

    if (!validateParams.success) {
      logger.error('Invalid parameters for CustomersController index', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    const result = await this.customers.customersIndex(validateParams.data)
    logger.info('CustomersController index succeeded')
    return response.ok({ data: result })
  }

  async show({ params, response }: HttpContext) {
    logger.info('CustomersController show called', { params })
    const validateId = UuidSchema.safeParse(params)

    if (!validateId.success) {
      logger.error('Invalid parameters for CustomersController show', validateId.error)
      return response.badRequest(validateId.error)
    }

    const customer = await this.customers.getCustomer(validateId.data.id)
    logger.info('CustomersController show succeeded', { customerId: customer.id })
    return response.ok({ data: customer })
  }

  async update({ params, request, response }: HttpContext) {
    logger.info('CustomersController update called', { params, body: request.body() })
    const validateId = UuidSchema.safeParse(params)
    const validateRequest = UpdateCustomerRequestSchema.safeParse(request.body())

    if (!validateId.success || !validateRequest.success) {
      return response.badRequest({
        idError: !validateId.success ? validateId.error : null,
        bodyError: !validateRequest.success ? validateRequest.error : null,
      })
    }

    const updatedProfile = await this.customers.updateInfo(validateId.data.id, validateRequest.data)
    logger.info('CustomersController update succeeded', { customerId: validateId.data.id })
    return response.ok({ data: updatedProfile })
  }

  async destroy({ params, response }: HttpContext) {
    logger.info('CustomersController destroy called', { params })
    const validateId = UuidSchema.safeParse(params)

    if (!validateId.success) {
      return response.badRequest(validateId.error)
    }

    await this.customers.deleteCustomer(validateId.data.id)
    logger.info('CustomersController destroy succeeded', { customerId: validateId.data.id })
    return response.noContent()
  }

  async showAddresses({ params, response }: HttpContext) {
    logger.info('CustomersController showAddresses called', { params })
    const validateId = UuidSchema.safeParse(params)

    if (!validateId.success) {
      return response.badRequest(validateId.error)
    }

    const addresses = await this.customers.getCustomerAddresses(validateId.data.id)
    logger.info('CustomersController showAddresses succeeded')
    return response.ok({ data: addresses })
  }

  async storeAddress({ params, request, response }: HttpContext) {
    logger.info('CustomersController storeAddress called', { params, body: request.body() })
    const validateId = UuidSchema.safeParse(params)

    // Inject userId into body for validation
    const payload = request.body()
    if (validateId.success) {
      payload.userId = validateId.data.id
    }
    const validateRequest = AddressDtoSchema.safeParse(payload)

    if (!validateId.success || !validateRequest.success) {
      return response.badRequest({
        idError: !validateId.success ? validateId.error : null,
        bodyError: !validateRequest.success ? validateRequest.error : null,
      })
    }

    const address = await this.customers.createCustomerAddress(
      validateId.data.id,
      validateRequest.data
    )
    logger.info('CustomersController storeAddress succeeded')
    return response.created({ data: address })
  }

  async updateAddress({ params, request, response }: HttpContext) {
    logger.info('CustomersController updateAddress called', { params, body: request.body() })
    const validateParams = CustomerAddressParamsSchema.safeParse(params)
    const validateRequest = AddressUpdateRequestSchema.safeParse(request.body())

    if (!validateParams.success || !validateRequest.success) {
      return response.badRequest({
        paramsError: !validateParams.success ? validateParams.error : null,
        bodyError: !validateRequest.success ? validateRequest.error : null,
      })
    }

    const address = await this.customers.updateCustomerAddress(
      validateParams.data.id,
      validateParams.data.address_id,
      validateRequest.data
    )
    logger.info('CustomersController updateAddress succeeded')
    return response.ok({ data: address })
  }

  async setShippingAddress({ params, response }: HttpContext) {
    logger.info('CustomersController setShippingAddress called', { params })
    const validateParams = CustomerAddressParamsSchema.safeParse(params)

    if (!validateParams.success) {
      return response.badRequest(validateParams.error)
    }

    const profile = await this.customers.setDefaultShippingAddress(
      validateParams.data.id,
      validateParams.data.address_id
    )
    logger.info('CustomersController setShippingAddress succeeded')
    return response.ok({ data: profile })
  }

  async setBillingAddress({ params, response }: HttpContext) {
    logger.info('CustomersController setBillingAddress called', { params })
    const validateParams = CustomerAddressParamsSchema.safeParse(params)

    if (!validateParams.success) {
      return response.badRequest(validateParams.error)
    }

    const profile = await this.customers.setDefaultBillingAddress(
      validateParams.data.id,
      validateParams.data.address_id
    )
    logger.info('CustomersController setBillingAddress succeeded')
    return response.ok({ data: profile })
  }
}
