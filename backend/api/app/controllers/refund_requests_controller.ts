import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import logger from '@adonisjs/core/services/logger'
import { RefundRequestsService } from '#services/refund_requests_service'
import {
  RefundRequestCreateSchema,
  RefundRequestUpdateSchema,
  RefundRequestIndexSchema,
  RefundRequestConfirmReturnSchema,
  RefundRequestConfirmPayoutSchema,
} from '@pentacore/validators'
import { z } from 'zod'
import { UserType } from '@pentacore/models'

@inject()
export default class RefundRequestsController {
  constructor(protected service: RefundRequestsService) {}

  async index({ auth, request, response }: HttpContext) {
    logger.info('RefundRequestsController index called')
    const validateRequest = RefundRequestIndexSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      return response.badRequest(validateRequest.error)
    }

    const user = auth.user!
    const filters = validateRequest.data

    if (user.userType === UserType.CUSTOMER || user.userType === UserType.GUEST_CUSTOMER) {
      filters.customerId = user.id
    }

    const requests = await this.service.index(filters)
    return response.ok({ data: requests })
  }

  async show({ auth, params, response }: HttpContext) {
    logger.info('RefundRequestsController show called', { params })
    const id = z.coerce.number().safeParse(params.id)

    if (!id.success) {
      return response.badRequest(id.error)
    }

    const user = auth.user!
    const isCustomer =
      user.userType === UserType.CUSTOMER || user.userType === UserType.GUEST_CUSTOMER
    const customerId = isCustomer ? user.id : undefined

    try {
      const request = await this.service.show(id.data, customerId)
      return response.ok({ data: request })
    } catch (error) {
      return response.notFound({ message: 'Refund request not found' })
    }
  }

  async store({ auth, request, response }: HttpContext) {
    logger.info('RefundRequestsController store called', { body: request.body() })
    const validateRequest = RefundRequestCreateSchema.safeParse(request.body())

    if (!validateRequest.success) {
      return response.badRequest(validateRequest.error)
    }

    const refundRequest = await this.service.store(validateRequest.data, auth.user!.id)
    return response.created({ data: refundRequest })
  }

  async update({ params, request, response }: HttpContext) {
    logger.info('RefundRequestsController update called', { params, body: request.body() })
    const id = z.coerce.number().safeParse(params.id)
    const validateRequest = RefundRequestUpdateSchema.safeParse(request.body())

    if (!id.success || !validateRequest.success) {
      return response.badRequest({
        idError: !id.success ? id.error : null,
        bodyError: !validateRequest.success ? validateRequest.error : null,
      })
    }

    const result = await this.service.update(id.data, validateRequest.data)
    return response.ok({ data: result })
  }

  async destroy({ params, response }: HttpContext) {
    logger.info('RefundRequestsController destroy called', { params })
    const id = z.coerce.number().safeParse(params.id)

    if (!id.success) {
      return response.badRequest(id.error)
    }

    await this.service.destroy(id.data)
    return response.noContent()
  }

  async approve({ auth, params, request, response }: HttpContext) {
    logger.info('RefundRequestsController approve called', { params })
    const id = z.coerce.number().safeParse(params.id)

    if (!id.success) {
      return response.badRequest(id.error)
    }

    const result = await this.service.approve(id.data, auth.user!.id, request.body())
    return response.ok({ data: result })
  }

  async confirmReturn({ auth, params, request, response }: HttpContext) {
    logger.info('RefundRequestsController confirmReturn called', { params })
    const id = z.coerce.number().safeParse(params.id)
    const validateRequest = RefundRequestConfirmReturnSchema.safeParse(request.body())

    if (!id.success || !validateRequest.success) {
      return response.badRequest({
        idError: !id.success ? id.error : null,
        bodyError: !validateRequest.success ? validateRequest.error : null,
      })
    }

    const result = await this.service.confirmReturn(id.data, auth.user!.id, validateRequest.data)
    return response.ok({ data: result })
  }

  async confirmPayout({ auth, params, request, response }: HttpContext) {
    logger.info('RefundRequestsController confirmPayout called', { params })
    const id = z.coerce.number().safeParse(params.id)
    const validateRequest = RefundRequestConfirmPayoutSchema.safeParse(request.body())

    if (!id.success || !validateRequest.success) {
      return response.badRequest({
        idError: !id.success ? id.error : null,
        bodyError: !validateRequest.success ? validateRequest.error : null,
      })
    }

    const result = await this.service.confirmPayout(id.data, auth.user!.id, validateRequest.data)
    return response.ok({ data: result })
  }

  async reject({ auth, params, request, response }: HttpContext) {
    logger.info('RefundRequestsController reject called', { params })
    const id = z.coerce.number().safeParse(params.id)

    if (!id.success) {
      return response.badRequest(id.error)
    }

    const result = await this.service.reject(id.data, auth.user!.id, request.body())
    return response.ok({ data: result })
  }

  async underReview({ params, response }: HttpContext) {
    logger.info('RefundRequestsController underReview called', { params })
    const id = z.coerce.number().safeParse(params.id)

    if (!id.success) {
      return response.badRequest(id.error)
    }

    const result = await this.service.markAsUnderReview(id.data)
    return response.ok({ data: result })
  }
}
