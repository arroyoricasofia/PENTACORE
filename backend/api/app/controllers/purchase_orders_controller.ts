// import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import PurchaseOrdersService from '#services/purchase_orders_service'
import type { HttpContext } from '@adonisjs/core/http'
import { Exception } from '@adonisjs/core/exceptions'
import logger from '@adonisjs/core/services/logger'
import { z } from 'zod'
import {
  PurchaseOrderCreateRequestSchema,
  ConfirmPurchaseOrderRequestSchema,
  UpdatePurchaseOrderRequestSchema,
  UpdatePurchaseOrderItemsRequestSchema,
} from '@pentacore/validators'

@inject()
export default class PurchaseOrdersController {
  constructor(protected purchaseOrders: PurchaseOrdersService) {}

  async store({ auth, request, response }: HttpContext) {
    logger.info('Creating new purchase order with request data', request.body())
    const validateRequest = PurchaseOrderCreateRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.info(validateRequest.error)
      logger.error('Invalid purchase order creation request', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    try {
      const purchaseOrder = await this.purchaseOrders.createPurchaseOrder(
        validateRequest.data,
        auth.user!.id
      )
      logger.info('Purchase order created successfully', purchaseOrder)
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

  async update({ params, request, response }: HttpContext) {
    logger.info('Updating purchase order with request data', {
      inventoryOrderId: params.id,
      body: request.body(),
    })
    const validateId = z.uuid().safeParse(params.id)
    const validateRequest = UpdatePurchaseOrderRequestSchema.safeParse(request.body())

    if (!validateId.success) {
      logger.error('Invalid inventory order ID provided for update', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.error('Invalid purchase order update request', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    try {
      const result = await this.purchaseOrders.updatePurchaseOrder(
        validateId.data,
        validateRequest.data
      )
      logger.info('Purchase order updated successfully')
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

  async updatePurchaseOrderItems({ params, request, response }: HttpContext) {
    logger.info('Updating purchase order items with request data', {
      inventoryOrderId: params.id,
      body: request.body(),
    })
    const validateId = z.uuid().safeParse(params.id)
    const validateRequest = UpdatePurchaseOrderItemsRequestSchema.safeParse(request.body())

    if (!validateId.success) {
      logger.error('Invalid inventory order ID provided for items update', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.error('Invalid purchase order items update request', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    try {
      const result = await this.purchaseOrders.updatePurchaseOrderItems(
        validateId.data,
        validateRequest.data
      )
      logger.info('Purchase order items updated successfully')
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

  async confirm({ auth, params, request, response }: HttpContext) {
    logger.info('Confirming purchase order with request data', {
      transferId: params.id,
      body: request.body(),
    })
    const validateId = z.uuid().safeParse(params.id)
    const validateRequest = ConfirmPurchaseOrderRequestSchema.safeParse(request.body())

    if (!validateId.success) {
      logger.error('Invalid purchase order ID provided for confirmation', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.error('Invalid purchase order confirmation request', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    try {
      await this.purchaseOrders.confirmPurchaseOrder(
        validateId.data,
        validateRequest.data,
        auth.user!.id
      )
      logger.info('Purchase order confirmed successfully')
      return response.ok({ message: 'Purchase order confirmed successfully' })
    } catch (error) {
      logger.error('Error confirming purchase order', error)
      return response.internalServerError({ message: 'Failed to confirm purchase order' })
    }
  }
}
