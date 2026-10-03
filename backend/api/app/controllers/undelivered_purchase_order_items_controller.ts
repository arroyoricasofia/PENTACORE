import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'
import {
  AdjustUndeliveredPurchaseOrderItemRequestSchema,
  IndexUndeliveredPurchaseOrderItemsRequestSchema,
} from '@pentacore/validators'
import UndeliveredPurchaseOrderItemsService from '#services/undelivered_purchase_order_items_service'
import { parseError } from '#helpers/error_narrowing'

@inject()
export default class UndeliveredPurchaseOrderItemsController {
  constructor(protected undeliveredItems: UndeliveredPurchaseOrderItemsService) {}

  // GET /undelivered-purchase-order-items
  async index({ request, response, bouncer, logger }: HttpContext) {
    logger.trace('UndeliveredPurchaseOrderItemsController index called', { query: request.qs() })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PROCUREMENT_MANAGE)

    const validateRequest = IndexUndeliveredPurchaseOrderItemsRequestSchema.safeParse(request.qs())
    if (!validateRequest.success) {
      logger.warn(
        'Invalid query params for UndeliveredPurchaseOrderItemsController.index',
        validateRequest.error
      )
      return response.badRequest(validateRequest.error)
    }

    try {
      const result = await this.undeliveredItems.index(validateRequest.data)
      return response.ok(result)
    } catch (error) {
      const parsedError = parseError(error)
      logger.error('Error indexing undelivered purchase order items', error)
      return response
        .status(parsedError.status || 500)
        .send({ message: parsedError.message || 'Failed to fetch undelivered items' })
    }
  }

  // PATCH /undelivered-purchase-order-items/add
  async add({ request, response, bouncer, logger }: HttpContext) {
    logger.trace('UndeliveredPurchaseOrderItemsController add called', { body: request.body() })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PROCUREMENT_MANAGE)

    const validateBody = AdjustUndeliveredPurchaseOrderItemRequestSchema.safeParse(request.body())
    if (!validateBody.success) {
      logger.warn('Invalid body for undelivered items add', validateBody.error)
      return response.badRequest(validateBody.error)
    }

    const { supplierId, variationId, amount } = validateBody.data

    try {
      const result = await this.undeliveredItems.adjust(supplierId, variationId, amount)
      logger.trace('Undelivered item incremented', { supplierId, variationId, delta: amount })
      return response.ok({ data: result })
    } catch (error) {
      const parsedError = parseError(error)
      logger.error('Error adding undelivered purchase order item', error)
      return response
        .status(parsedError.status || 500)
        .send({ message: parsedError.message || 'Failed to add undelivered item' })
    }
  }

  // PATCH /undelivered-purchase-order-items/decrease
  async decrease({ request, response, bouncer, logger }: HttpContext) {
    logger.trace('UndeliveredPurchaseOrderItemsController decrease called', {
      body: request.body(),
    })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PROCUREMENT_MANAGE)

    const validateBody = AdjustUndeliveredPurchaseOrderItemRequestSchema.safeParse(request.body())
    if (!validateBody.success) {
      logger.warn('Invalid body for undelivered items decrease', validateBody.error)
      return response.badRequest(validateBody.error)
    }

    const { supplierId, variationId, amount } = validateBody.data

    try {
      const result = await this.undeliveredItems.adjust(supplierId, variationId, -amount)
      logger.trace('Undelivered item decremented', { supplierId, variationId, delta: -amount })
      return response.ok({ data: result })
    } catch (error) {
      const parsedError = parseError(error)
      logger.error('Error decreasing undelivered purchase order item', error)
      return response
        .status(parsedError.status || 500)
        .send({ message: parsedError.message || 'Failed to decrease undelivered item' })
    }
  }
}
