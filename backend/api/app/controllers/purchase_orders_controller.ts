// import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import PurchaseOrdersService from '#services/purchase_orders_service'
import type { HttpContext } from '@adonisjs/core/http'
import logger from '@adonisjs/core/services/logger'
import { z } from 'zod'
import {
  PurchaseOrderCreateRequestSchema,
  ConfirmPurchaseOrderRequestSchema,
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
    } catch (error) {
      logger.error('Error creating purchase order', error)
      return response.internalServerError({ message: 'Failed to create purchase order' })
    }
  }

  async update({ params, request, response }: HttpContext) {
    logger.info('Updating purchase order with parameters and request data', {
      params,
      body: request.body(),
    })
    const { id } = params
    const validateId = z.uuid().safeParse(id)
    const validateRequest = z
      .object({
        supplierId: z.uuid(),
      })
      .safeParse(request.body())

    if (!validateId.success) {
      logger.error('Invalid purchase order ID provided for update', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.error('Invalid purchase order update request', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    try {
      const purchaseOrder = await this.purchaseOrders.updateSupplier(
        validateId.data,
        validateRequest.data.supplierId
      )

      logger.info('Purchase order updated successfully', purchaseOrder)
      return response.ok({ data: purchaseOrder })
    } catch (error) {
      logger.error('Error updating purchase order', error)
      return response.internalServerError({ message: 'Failed to update purchase order' })
    }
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
