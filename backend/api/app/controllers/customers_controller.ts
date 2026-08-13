import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { CustomersService } from '#services/customers_service'
import {
  CustomerIndexRequestSchema,
  UpdateCustomerRequestSchema,
  UuidSchema,
  AddressDtoSchema,
  AddressUpdateRequestSchema,
  CustomerAddressRequestParamsSchema,
} from '@pentacore/validators'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class CustomersController {
  constructor(protected customers: CustomersService) {}

  async index({ logger, request, response, bouncer }: HttpContext) {
    logger.trace('CustomersController index called', { query: request.qs() })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.CUSTOMER_READ)
    const validateParams = CustomerIndexRequestSchema.safeParse(request.qs())

    if (!validateParams.success) {
      logger.warn('Invalid parameters for CustomersController index', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    const result = await this.customers.customersIndex(validateParams.data)
    logger.info('CustomersController index succeeded')
    return response.ok({ data: result })
  }

  async show({ logger, params, response, auth, bouncer }: HttpContext) {
    logger.trace('CustomersController show called', { params })
    await bouncer
      .with(UnifiedPolicy)
      .authorize('resource', auth.user!.id, PermissionAction.CUSTOMER_READ)
    const validateId = UuidSchema.safeParse(params)

    if (!validateId.success) {
      logger.warn('Invalid parameters for CustomersController show', validateId.error)
      return response.badRequest(validateId.error)
    }

    const customer = await this.customers.getCustomer(validateId.data.id)
    logger.info('CustomersController show succeeded', { customerId: customer.id })
    return response.ok({ data: customer })
  }

  async update({ logger, params, request, response, auth, bouncer }: HttpContext) {
    logger.trace('CustomersController update called', { params, body: request.body() })
    await bouncer
      .with(UnifiedPolicy)
      .authorize('resource', auth.user!.id, PermissionAction.CUSTOMER_MANAGE)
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

  async destroy({ logger, params, response, bouncer }: HttpContext) {
    logger.trace('CustomersController destroy called', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.CUSTOMER_MANAGE)
    const validateId = UuidSchema.safeParse(params)

    if (!validateId.success) {
      return response.badRequest(validateId.error)
    }

    await this.customers.deleteCustomer(validateId.data.id)
    logger.info('CustomersController destroy succeeded', { customerId: validateId.data.id })
    return response.noContent()
  }

  async showAddresses({ logger, params, response, auth, bouncer }: HttpContext) {
    logger.trace('CustomersController showAddresses called', { params })
    await bouncer
      .with(UnifiedPolicy)
      .authorize('resource', auth.user!.id, PermissionAction.CUSTOMER_READ)
    const validateId = UuidSchema.safeParse(params)

    if (!validateId.success) {
      return response.badRequest(validateId.error)
    }

    const addresses = await this.customers.getCustomerAddresses(validateId.data.id)
    logger.info('CustomersController showAddresses succeeded')
    return response.ok({ data: addresses })
  }

  async storeAddress({ logger, params, request, response, auth, bouncer }: HttpContext) {
    logger.trace('CustomersController storeAddress called', { params, body: request.body() })
    await bouncer
      .with(UnifiedPolicy)
      .authorize('resource', auth.user!.id, PermissionAction.CUSTOMER_MANAGE)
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

  async updateAddress({ logger, params, request, response, auth, bouncer }: HttpContext) {
    logger.trace('CustomersController updateAddress called', { params, body: request.body() })
    await bouncer
      .with(UnifiedPolicy)
      .authorize('resource', auth.user!.id, PermissionAction.CUSTOMER_MANAGE)
    const validateParams = CustomerAddressRequestParamsSchema.safeParse(params)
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

  async setShippingAddress({ logger, params, response, auth, bouncer }: HttpContext) {
    logger.trace('CustomersController setShippingAddress called', { params })
    await bouncer
      .with(UnifiedPolicy)
      .authorize('resource', auth.user!.id, PermissionAction.CUSTOMER_MANAGE)
    const validateParams = CustomerAddressRequestParamsSchema.safeParse(params)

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

  async setBillingAddress({ logger, params, response, auth, bouncer }: HttpContext) {
    logger.trace('CustomersController setBillingAddress called', { params })
    await bouncer
      .with(UnifiedPolicy)
      .authorize('resource', auth.user!.id, PermissionAction.CUSTOMER_MANAGE)
    const validateParams = CustomerAddressRequestParamsSchema.safeParse(params)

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

  async destroyAddress({ logger, params, response, auth, bouncer }: HttpContext) {
    logger.trace('CustomersController destroyAddress called', { params })
    await bouncer
      .with(UnifiedPolicy)
      .authorize('resource', auth.user!.id, PermissionAction.CUSTOMER_MANAGE)
    const validateParams = CustomerAddressRequestParamsSchema.safeParse(params)

    if (!validateParams.success) {
      return response.badRequest(validateParams.error)
    }

    await this.customers.deleteCustomerAddress(
      validateParams.data.id,
      validateParams.data.address_id,
      auth.user!
    )
    logger.info('CustomersController destroyAddress succeeded')
    return response.ok({ message: 'Address deleted successfully' })
  }
}
