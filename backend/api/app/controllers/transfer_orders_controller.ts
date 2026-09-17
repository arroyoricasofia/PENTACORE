import { inject } from '@adonisjs/core'
import TransferOrdersService from '#services/transfer_orders_service'
import type { HttpContext } from '@adonisjs/core/http'
import {
  ConfirmTransferOrderRequestSchema,
  TransferOrderCreateRequestSchema,
  UpdateTransferOrderDetailsRequestSchema,
  UpdateTransferOrderItemsRequestSchema,
} from '@pentacore/validators'
import { z } from 'zod'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'
import InventoryOrder from '#models/inventory_order'

@inject()
export default class TransferOrdersController {
  constructor(protected transferOrders: TransferOrdersService) {}

  async store({ logger, auth, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.WAREHOUSE_MANAGE)
    logger.trace('Creating new transfer order with request data', request.body())
    const validateRequest = TransferOrderCreateRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Invalid transfer order creation request', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const transferOrder = await this.transferOrders.createTransferOrder(
        validateRequest.data,
        auth.user!.id
      )
      logger.trace('Transfer order created successfully', transferOrder)
      return response.ok({ data: transferOrder })
    } catch (error) {
      logger.error('Error creating transfer order', error)
      return response.internalServerError({ message: 'Failed to create transfer order' })
    }
  }

  async update({ logger, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.WAREHOUSE_MANAGE)
    logger.trace('Updating transfer order details with parameters and request data', {
      params,
      body: request.body(),
    })
    const { id } = params
    const validateId = z.uuid().safeParse(id)
    const validateRequest = UpdateTransferOrderDetailsRequestSchema.safeParse(request.body())

    if (!validateId.success) {
      logger.warn('Invalid transfer order ID provided for update', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.warn('Invalid transfer order details update request', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const transferOrder = await this.transferOrders.updateTransferOrderDetails(
        validateId.data,
        validateRequest.data
      )
      logger.trace('Transfer order details updated successfully')
      return response.ok({ data: transferOrder })
    } catch (error: unknown) {
      logger.error('Error updating transfer order details', error)

      return response.internalServerError({
        message: 'Failed to update transfer order details',
        details: error instanceof Error ? error.message : String(error),
      })
    }
  }

  async updateItems({ logger, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.WAREHOUSE_MANAGE)
    logger.trace('Updating transfer order items with parameters and request data', {
      params,
      body: request.body(),
    })
    const { id } = params
    const validateId = z.uuid().safeParse(id)
    const validateRequest = UpdateTransferOrderItemsRequestSchema.safeParse(request.body())

    if (!validateId.success) {
      logger.warn('Invalid transfer order ID provided for items update', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.warn('Invalid transfer order items update request', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const transferOrder = await this.transferOrders.updateTransferOrderItems(
        validateId.data,
        validateRequest.data
      )
      logger.trace('Transfer order items updated successfully')
      return response.ok({ data: transferOrder })
    } catch (error: unknown) {
      logger.error('Error updating transfer order items', error)

      return response.internalServerError({
        message: 'Failed to update transfer order items',
        details: error instanceof Error ? error.message : String(error),
      })
    }
  }

  async confirm({ logger, params, auth, request, response, bouncer }: HttpContext) {
    logger.trace('Confirming transfer order with request data', request.body())
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.warn('Invalid transfer order ID provided for confirmation', validateId.error)
      return response.badRequest(validateId.error)
    }

    const inventoryOrder = await InventoryOrder.findOrFail(validateId.data)

    await bouncer
      .with(UnifiedPolicy)
      .authorize('warehouseAction', inventoryOrder.warehouseId, PermissionAction.WAREHOUSE_MANAGE)

    const validateRequest = ConfirmTransferOrderRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn('Invalid transfer order confirmation request', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    try {
      await this.transferOrders.confirmTransferOrder(
        validateId.data,
        validateRequest.data,
        auth.user!.id
      )
      logger.trace('Transfer order confirmed successfully')
      return response.ok({ message: 'Transfer order confirmed successfully' })
    } catch (error) {
      logger.error('Error confirming transfer order', error)
      const message = error instanceof Error ? error.message : String(error)
      if (message.startsWith('Insufficient')) {
        return response.status(422).send({ message })
      }
      const status = (error as any)?.status || 400
      return response
        .status(status)
        .send({ message: message || 'Failed to confirm transfer order' })
    }
  }
}
