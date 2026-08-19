import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import CustomerProductDiscountsService from '#services/customer_product_discounts_service'
import {
  CustomerProductDiscountCreateRequestSchema,
  CustomerProductDiscountIndexRequestSchema,
  CustomerProductDiscountUpdateRequestSchema,
} from '@pentacore/validators'
import { z } from 'zod'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class CustomerProductDiscountsController {
  constructor(protected customerProductDiscounts: CustomerProductDiscountsService) {}

  async index({ logger, params, request, response, bouncer }: HttpContext) {
    logger.trace('CustomerProductDiscountsController.index called', { params, qs: request.qs() })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.CUSTOMER_READ)

    const validateCustomerId = z
      .uuid('Customer ID must be a valid UUID')
      .safeParse(params.customer_id ?? params.id)
    if (!validateCustomerId.success) {
      logger.warn('Invalid customer ID for product discounts index', validateCustomerId.error)
      return response.badRequest(validateCustomerId.error.message)
    }

    const validateQuery = CustomerProductDiscountIndexRequestSchema.safeParse(request.qs())
    if (!validateQuery.success) {
      logger.warn('Invalid query parameters for product discounts index', validateQuery.error)
      return response.badRequest(validateQuery.error.message)
    }

    try {
      const result = await this.customerProductDiscounts.indexDiscounts(
        validateCustomerId.data,
        validateQuery.data
      )
      logger.info('CustomerProductDiscountsController.index succeeded', {
        customerId: validateCustomerId.data,
        count: result.data.length,
      })
      return response.ok(result)
    } catch (error) {
      logger.error('Error fetching customer product discounts', error)
      return response.notFound({ message: 'Customer not found' })
    }
  }

  async store({ logger, params, request, response, auth, bouncer }: HttpContext) {
    logger.trace('CustomerProductDiscountsController.store called', {
      params,
      body: request.body(),
    })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.CUSTOMER_DISCOUNT_MANAGE)

    const customerId =
      params.customer_id ?? params.id ?? request.body()?.user_id ?? request.body()?.userId
    const validateCustomerId = z.uuid('Customer ID must be a valid UUID').safeParse(customerId)
    if (!validateCustomerId.success) {
      logger.warn('Invalid customer ID for product discount store', validateCustomerId.error)
      return response.badRequest(validateCustomerId.error.message)
    }

    const validateRequest = CustomerProductDiscountCreateRequestSchema.safeParse(request.body())
    if (!validateRequest.success) {
      logger.warn('Invalid request body for product discount store', validateRequest.error)
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const discount = await this.customerProductDiscounts.createDiscount(
        validateCustomerId.data,
        validateRequest.data,
        auth.user
      )
      logger.info('CustomerProductDiscountsController.store succeeded', {
        customerId: validateCustomerId.data,
        variationId: validateRequest.data.variationId,
      })
      return response.created({ data: discount })
    } catch (error) {
      logger.error('Error creating customer product discount', error)
      return response.badRequest({
        message: error instanceof Error ? error.message : 'Failed to create discount',
      })
    }
  }

  async update({ logger, params, request, response, auth, bouncer }: HttpContext) {
    logger.trace('CustomerProductDiscountsController.update called', {
      params,
      body: request.body(),
    })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.CUSTOMER_DISCOUNT_MANAGE)

    const customerId = params.customer_id ?? params.id ?? params.user_id
    const variationId = params.variation_id ?? params.variationId

    const validateCustomerId = z.uuid('Customer ID must be a valid UUID').safeParse(customerId)
    const validateVariationId = z.coerce
      .number()
      .int()
      .positive('Variation ID must be a positive integer')
      .safeParse(variationId)

    if (!validateCustomerId.success || !validateVariationId.success) {
      return response.badRequest({
        customerIdError: !validateCustomerId.success ? validateCustomerId.error.message : null,
        variationIdError: !validateVariationId.success ? validateVariationId.error.message : null,
      })
    }

    const validateRequest = CustomerProductDiscountUpdateRequestSchema.safeParse(request.body())
    if (!validateRequest.success) {
      logger.warn('Invalid request body for product discount update', validateRequest.error)
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const discount = await this.customerProductDiscounts.updateDiscount(
        validateCustomerId.data,
        validateVariationId.data,
        validateRequest.data.price,
        auth.user
      )
      logger.info('CustomerProductDiscountsController.update succeeded', {
        customerId: validateCustomerId.data,
        variationId: validateVariationId.data,
      })
      return response.ok({ data: discount })
    } catch (error) {
      logger.error('Error updating customer product discount', error)
      return response.notFound({ message: 'Customer product discount not found' })
    }
  }

  async approve({ logger, params, response, auth, bouncer }: HttpContext) {
    logger.trace('CustomerProductDiscountsController.approve called', { params })
    await bouncer
      .with(UnifiedPolicy)
      .authorize('action', PermissionAction.CUSTOMER_DISCOUNT_APPROVE)

    const customerId = params.customer_id ?? params.id ?? params.user_id
    const variationId = params.variation_id ?? params.variationId

    const validateCustomerId = z.uuid('Customer ID must be a valid UUID').safeParse(customerId)
    const validateVariationId = z.coerce
      .number()
      .int()
      .positive('Variation ID must be a positive integer')
      .safeParse(variationId)

    if (!validateCustomerId.success || !validateVariationId.success) {
      return response.badRequest({
        customerIdError: !validateCustomerId.success ? validateCustomerId.error.message : null,
        variationIdError: !validateVariationId.success ? validateVariationId.error.message : null,
      })
    }

    try {
      const discount = await this.customerProductDiscounts.approveDiscount(
        validateCustomerId.data,
        validateVariationId.data,
        auth.user
      )
      logger.info('CustomerProductDiscountsController.approve succeeded', {
        customerId: validateCustomerId.data,
        variationId: validateVariationId.data,
      })
      return response.ok({ data: discount })
    } catch (error) {
      logger.error('Error approving customer product discount', error)
      return response.notFound({ message: 'Customer product discount not found' })
    }
  }

  async reject({ logger, params, response, auth, bouncer }: HttpContext) {
    logger.trace('CustomerProductDiscountsController.reject called', { params })
    await bouncer
      .with(UnifiedPolicy)
      .authorize('action', PermissionAction.CUSTOMER_DISCOUNT_APPROVE)

    const customerId = params.customer_id ?? params.id ?? params.user_id
    const variationId = params.variation_id ?? params.variationId

    const validateCustomerId = z.uuid('Customer ID must be a valid UUID').safeParse(customerId)
    const validateVariationId = z.coerce
      .number()
      .int()
      .positive('Variation ID must be a positive integer')
      .safeParse(variationId)

    if (!validateCustomerId.success || !validateVariationId.success) {
      return response.badRequest({
        customerIdError: !validateCustomerId.success ? validateCustomerId.error.message : null,
        variationIdError: !validateVariationId.success ? validateVariationId.error.message : null,
      })
    }

    try {
      const discount = await this.customerProductDiscounts.rejectDiscount(
        validateCustomerId.data,
        validateVariationId.data,
        auth.user
      )
      logger.info('CustomerProductDiscountsController.reject succeeded', {
        customerId: validateCustomerId.data,
        variationId: validateVariationId.data,
      })
      return response.ok({ data: discount, deleted: !discount })
    } catch (error) {
      logger.error('Error rejecting customer product discount', error)
      return response.notFound({ message: 'Customer product discount not found' })
    }
  }

  async destroy({ logger, params, response, auth, bouncer }: HttpContext) {
    logger.trace('CustomerProductDiscountsController.destroy called', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.CUSTOMER_DISCOUNT_MANAGE)

    const customerId = params.customer_id ?? params.id ?? params.user_id
    const variationId = params.variation_id ?? params.variationId

    const validateCustomerId = z.uuid('Customer ID must be a valid UUID').safeParse(customerId)
    const validateVariationId = z.coerce
      .number()
      .int()
      .positive('Variation ID must be a positive integer')
      .safeParse(variationId)

    if (!validateCustomerId.success || !validateVariationId.success) {
      return response.badRequest({
        customerIdError: !validateCustomerId.success ? validateCustomerId.error.message : null,
        variationIdError: !validateVariationId.success ? validateVariationId.error.message : null,
      })
    }

    try {
      await this.customerProductDiscounts.deleteDiscount(
        validateCustomerId.data,
        validateVariationId.data,
        auth.user
      )
      logger.info('CustomerProductDiscountsController.destroy succeeded', {
        customerId: validateCustomerId.data,
        variationId: validateVariationId.data,
      })
      return response.noContent()
    } catch (error) {
      logger.error('Error deleting customer product discount', error)
      return response.notFound({ message: 'Customer product discount not found' })
    }
  }
}
