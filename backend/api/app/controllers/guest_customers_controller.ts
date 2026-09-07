import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { GuestCustomersService } from '#services/guest_customers_service'
import {
  GuestCustomerCreateRequestSchema,
  GuestCustomerUpdateRequestSchema,
  GuestCustomerIndexRequestSchema,
  UuidSchema,
} from '@pentacore/validators'
import { toError } from '#helpers/to_error'
import UnifiedPolicy from '#policies/unified_policy'

@inject()
export default class GuestCustomersController {
  constructor(protected guestCustomers: GuestCustomersService) {}

  async index({ logger, bouncer, request, response }: HttpContext) {
    logger.trace('GuestCustomersController index called', { query: request.qs() })
    await bouncer.with(UnifiedPolicy).authorize('action')
    const validateRequest = GuestCustomerIndexRequestSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      logger.warn(
        'Invalid parameters for GuestCustomersController index',
        validateRequest.error.message
      )
      return response.badRequest(validateRequest.error.message)
    }

    const result = await this.guestCustomers.index(validateRequest.data)
    logger.info('GuestCustomersController index succeeded')
    return response.ok({ data: result })
  }

  async store({ logger, bouncer, request, response }: HttpContext) {
    logger.trace('GuestCustomersController store called', { body: request.body() })
    await bouncer.with(UnifiedPolicy).authorize('action')
    const validateRequest = GuestCustomerCreateRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Invalid parameters for GuestCustomersController store', {
        errors: validateRequest.error.message,
      })
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const guestCustomer = await this.guestCustomers.store(validateRequest.data)
      logger.info('GuestCustomersController store succeeded', { guestCustomerId: guestCustomer.id })
      return response.created({ data: guestCustomer })
    } catch (error: unknown) {
      const parsedError = toError(error) as Error & { code?: string }

      logger.error('GuestCustomersController store failed', {
        message: parsedError.message,
        code: parsedError.code,
      })

      // Handle duplicate email specifically (Pre-check or Database constraint)
      if (parsedError.code === 'E_DUPLICATE_EMAIL' || parsedError.code === '23505') {
        return response.conflict({
          message:
            'A user with this email address already exists. Please use a different email or proceed as an existing customer.',
          error: parsedError.message,
        })
      }

      return response.internalServerError({
        message:
          'Failed to create guest customer. Please ensure all required fields are provided correctly.',
        error: parsedError.message,
      })
    }
  }

  async show({ logger, bouncer, params, response }: HttpContext) {
    logger.trace('GuestCustomersController show called', { params })
    await bouncer.with(UnifiedPolicy).authorize('action')
    const validateId = UuidSchema.safeParse(params)

    if (!validateId.success) {
      return response.badRequest(validateId.error)
    }

    const guestCustomer = await this.guestCustomers.show(validateId.data.id)
    logger.trace('GuestCustomersController show succeeded', { guestCustomerId: guestCustomer.id })
    return response.ok({ data: guestCustomer })
  }

  async update({ logger, bouncer, params, request, response }: HttpContext) {
    logger.trace('GuestCustomersController update called', { params, body: request.body() })
    await bouncer.with(UnifiedPolicy).authorize('action')
    const validateId = UuidSchema.safeParse(params)
    const validateRequest = GuestCustomerUpdateRequestSchema.safeParse(request.body())

    if (!validateId.success || !validateRequest.success) {
      return response.badRequest({
        idError: !validateId.success ? validateId.error : null,
        bodyError: !validateRequest.success ? validateRequest.error : null,
      })
    }

    try {
      const guestCustomer = await this.guestCustomers.update(
        validateId.data.id,
        validateRequest.data
      )
      logger.trace('GuestCustomersController update succeeded', {
        guestCustomerId: guestCustomer.id,
      })
      return response.ok({ data: guestCustomer })
    } catch (error: unknown) {
      const parsedError = toError(error) as Error & { code?: string }

      logger.error('GuestCustomersController update failed', {
        message: parsedError.message,
        code: parsedError.code,
      })

      if (parsedError.code === 'E_DUPLICATE_EMAIL' || parsedError.code === '23505') {
        return response.conflict({
          message:
            parsedError.message ||
            'A user with this email address already exists. Please use a different email.',
          error: parsedError.message,
        })
      }

      return response.internalServerError({
        message: 'Failed to update guest customer.',
        error: parsedError.message,
      })
    }
  }

  async destroy({ logger, bouncer, params, response }: HttpContext) {
    logger.trace('GuestCustomersController destroy called', { params })
    await bouncer.with(UnifiedPolicy).authorize('action')
    const validateId = UuidSchema.safeParse(params)

    if (!validateId.success) {
      return response.badRequest(validateId.error)
    }

    await this.guestCustomers.destroy(validateId.data.id)
    logger.trace('GuestCustomersController destroy succeeded', {
      guestCustomerId: validateId.data.id,
    })
    return response.noContent()
  }
}
