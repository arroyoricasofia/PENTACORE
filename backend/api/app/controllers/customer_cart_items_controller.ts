import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { CustomerCartItemsService } from '#services/customer_cart_items_service'
import { AddCartItemsRequestSchema } from '@pentacore/validators'
import { z } from 'zod'
import UnifiedPolicy from '#policies/unified_policy'

@inject()
export default class CustomerCartItemsController {
  constructor(protected customerCartItems: CustomerCartItemsService) {}

  async index({ logger, auth, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('customerOnly')
    logger.trace('Customer cart items index request created')
    const cartItems = await this.customerCartItems.getCartItems(auth.user!.id)
    return response.ok({ data: cartItems })
  }

  async store({ logger, auth, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('customerOnly')
    const validateRequest = AddCartItemsRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Invalid add cart item request: %o', validateRequest.error.message)
      return response.badRequest({
        message: 'Invalid request data',
        errors: validateRequest.error,
      })
    }

    try {
      await this.customerCartItems.addItem(auth.user!.id, validateRequest.data)
      return response.noContent()
    } catch (error: any) {
      const status: number = typeof error.status === 'number' ? error.status : 500
      logger.error('Failed to add item to cart', error)
      return response
        .status(status)
        .send({ message: error.message || 'Failed to add item to cart' })
    }
  }

  async increment({ logger, auth, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('customerOnly')
    logger.trace('Customer cart items increment request created', { params })
    const validateParams = z.coerce.number().int().min(1).safeParse(params.id)

    if (!validateParams.success) {
      logger.warn('Invalid incrementing the cart item', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    const cartItemId = validateParams.data
    await this.customerCartItems.increment(auth.user!.id, cartItemId)
    return response.noContent()
  }

  async decrement({ logger, auth, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('customerOnly')
    logger.trace('Customer cart items decrement request created', { params })
    const validateParams = z.coerce.number().int().min(1).safeParse(params.id)

    if (!validateParams.success) {
      logger.warn('Invalid decrementing the cart item', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    const cartItemId = validateParams.data
    await this.customerCartItems.decrement(auth.user!.id, cartItemId)
    return response.noContent()
  }

  async check({ logger, auth, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('customerOnly')
    logger.trace('Customer cart items check request created', { params })
    const validateParams = z.coerce.number().int().min(1).safeParse(params.id)

    if (!validateParams.success) {
      logger.warn('Invalid checking the cart item', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    const cartItemId = validateParams.data
    const checked = await this.customerCartItems.checkItem(auth.user!.id, cartItemId)
    return response.ok({ data: checked })
  }

  async destroy({ logger, auth, params, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('customerOnly')
    logger.trace('Customer cart items delete request created', { params })
    const validateParams = z.coerce.number().int().min(1).safeParse(params.id)

    if (!validateParams.success) {
      logger.warn('Invalid deleting the cart item', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    const cartItemId = validateParams.data
    await this.customerCartItems.removeItem(auth.user!.id, cartItemId)
    return response.noContent()
  }
}
