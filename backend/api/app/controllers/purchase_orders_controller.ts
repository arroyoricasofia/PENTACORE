// import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import PurchaseOrdersService from '#services/purchase_orders_service'
import type { HttpContext } from '@adonisjs/core/http'
import { Exception } from '@adonisjs/core/exceptions'
import { z } from 'zod'
import {
  PurchaseOrderCreateRequestSchema,
  ConfirmPurchaseOrderRequestSchema,
  UpdatePurchaseOrderRequestSchema,
  UpdatePurchaseOrderItemsRequestSchema,
  MarkPurchaseOrderPaidRequestSchema,
} from '@pentacore/validators'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'
import InventoryOrder from '#models/inventory_order'

@inject()
export default class PurchaseOrdersController {
  constructor(protected purchaseOrders: PurchaseOrdersService) {}

  async store({ logger, auth, request, response, bouncer }: HttpContext) {
    logger.trace('Creating new purchase order with request data', request.body())
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PROCUREMENT_MANAGE)
    const validateRequest = PurchaseOrderCreateRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Invalid purchase order creation request', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const purchaseOrder = await this.purchaseOrders.createPurchaseOrder(
        validateRequest.data,
        auth.user!.id,
        auth.user,
        { request, response } as any
      )
      logger.trace('Purchase order created successfully', purchaseOrder)
      return response.ok({ data: purchaseOrder })
    } catch (error: unknown) {
      logger.error('Error creating purchase order', error)

      if (error instanceof Exception) {
        return response.status(error.status).send({ message: error.message })
      }

      return response.internalServerError({
        message: 'Failed to create purchase order',
        details: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      })
    }
  }

  async update({ logger, params, request, response, bouncer }: HttpContext) {
    logger.trace('Updating purchase order with request data', {
      inventoryOrderId: params.id,
      body: request.body(),
    })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PROCUREMENT_MANAGE)
    const validateId = z.uuid().safeParse(params.id)
    const validateRequest = UpdatePurchaseOrderRequestSchema.safeParse(request.body())

    if (!validateId.success) {
      logger.warn('Invalid inventory order ID provided for update', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.warn('Invalid purchase order update request', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const result = await this.purchaseOrders.updatePurchaseOrder(
        validateId.data,
        validateRequest.data
      )
      logger.trace('Purchase order updated successfully')
      return response.ok({ data: result })
    } catch (error: unknown) {
      logger.error('Error updating purchase order', error)

      if (error instanceof Exception) {
        return response.status(error.status).send({ message: error.message })
      }

      return response.internalServerError({
        message: 'Failed to update purchase order',
        details: error instanceof Error ? error.message : String(error),
      })
    }
  }

  async updatePurchaseOrderItems({ logger, params, request, response, bouncer }: HttpContext) {
    logger.trace('Updating purchase order items with request data', {
      inventoryOrderId: params.id,
      body: request.body(),
    })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PROCUREMENT_MANAGE)
    const validateId = z.uuid().safeParse(params.id)
    const validateRequest = UpdatePurchaseOrderItemsRequestSchema.safeParse(request.body())

    if (!validateId.success) {
      logger.warn('Invalid inventory order ID provided for items update', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.warn('Invalid purchase order items update request', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const result = await this.purchaseOrders.updatePurchaseOrderItems(
        validateId.data,
        validateRequest.data
      )
      logger.trace('Purchase order items updated successfully')
      return response.ok({ data: result })
    } catch (error: unknown) {
      logger.error('Error updating purchase order items', error)

      if (error instanceof Exception) {
        return response.status(error.status).send({ message: error.message })
      }

      return response.internalServerError({
        message: 'Failed to update purchase order items',
        details: error instanceof Error ? error.message : String(error),
      })
    }
  }

  async updateItems(ctx: HttpContext) {
    return this.updatePurchaseOrderItems(ctx)
  }

  async confirm({ logger, auth, params, request, response, bouncer }: HttpContext) {
    logger.trace('Confirming purchase order with request data', {
      transferId: params.id,
      body: request.body(),
    })
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid purchase order ID provided for confirmation', validateId.error)
      return response.badRequest(validateId.error)
    }

    const inventoryOrder = await InventoryOrder.findOrFail(validateId.data)

    await bouncer
      .with(UnifiedPolicy)
      .authorize(
        'warehouseAction',
        inventoryOrder.warehouseId,
        PermissionAction.PROCUREMENT_CONFIRM
      )

    const validateRequest = ConfirmPurchaseOrderRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Invalid purchase order confirmation request', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    try {
      await this.purchaseOrders.confirmPurchaseOrder(
        validateId.data,
        validateRequest.data,
        auth.user!.id
      )
      logger.trace('Purchase order confirmed successfully')
      return response.ok({ message: 'Purchase order confirmed successfully' })
    } catch (error) {
      logger.error('Error confirming purchase order', error)
      const message = error instanceof Error ? error.message : String(error)
      if (message.startsWith('Insufficient')) {
        return response.status(422).send({ message })
      }
      return response.internalServerError({ message: 'Failed to confirm purchase order' })
    }
  }

  async markAsPaid({ logger, auth, params, request, response, bouncer }: HttpContext) {
    logger.trace('Marking purchase order as paid', { id: params.id, body: request.body() })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.PROCUREMENT_MANAGE)

    const validateId = z.coerce.number().int().positive().safeParse(params.id)
    if (!validateId.success) {
      logger.warn('Invalid purchase order ID for markAsPaid', validateId.error)
      return response.badRequest(validateId.error)
    }

    const validateRequest = MarkPurchaseOrderPaidRequestSchema.safeParse(request.body())
    if (!validateRequest.success) {
      logger.warn('Invalid request body for markAsPaid', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const result = await this.purchaseOrders.markAsPaid(
        validateId.data,
        validateRequest.data,
        auth.user!,
        { request, response } as any
      )
      logger.trace('Purchase order marked as paid', { id: validateId.data })
      return response.ok({ data: result })
    } catch (error: unknown) {
      logger.error('Error marking purchase order as paid', error)
      return response.internalServerError({
        message: 'Failed to mark purchase order as paid',
        details: error instanceof Error ? error.message : String(error),
      })
    }
  }
}
