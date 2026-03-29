import { inject } from '@adonisjs/core'
import TransferOrdersService from '#services/transfer_orders_service'
import type { HttpContext } from '@adonisjs/core/http'
import logger from '@adonisjs/core/services/logger'
import {
  ConfirmTransferOrderRequestSchema,
  TransferOrderCreateRequestSchema,
  UpdateTransferOrderDetailsRequestSchema,
  UpdateTransferOrderItemsRequestSchema,
} from '@pentacore/validators'
import { z } from 'zod'

@inject()
export default class TransferOrdersController {
  constructor(protected transferOrders: TransferOrdersService) {}

  async store({ auth, request, response }: HttpContext) {
    logger.info('Creating new transfer order with request data', request.body())
    const validateRequest = TransferOrderCreateRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.error('Invalid transfer order creation request', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    try {
      const transferOrder = await this.transferOrders.createTransferOrder(
        validateRequest.data,
        auth.user!.id
      )
      logger.info('Transfer order created successfully', transferOrder)
      return response.ok({ data: transferOrder })
    } catch (error) {
      logger.error('Error creating transfer order', error)
      return response.internalServerError({ message: 'Failed to create transfer order' })
    }
  }

  async update({ params, request, response }: HttpContext) {
    logger.info('Updating transfer order details with parameters and request data', {
      params,
      body: request.body(),
    })
    const { id } = params
    const validateId = z.uuid().safeParse(id)
    const validateRequest = UpdateTransferOrderDetailsRequestSchema.safeParse(request.body())

    if (!validateId.success) {
      logger.error('Invalid transfer order ID provided for update', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.error('Invalid transfer order details update request', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    try {
      const transferOrder = await this.transferOrders.updateTransferOrderDetails(
        validateId.data,
        validateRequest.data
      )
      logger.info('Transfer order details updated successfully')
      return response.ok({ data: transferOrder })
    } catch (error: unknown) {
      logger.error('Error updating transfer order details', error)

      return response.internalServerError({
        message: 'Failed to update transfer order details',
        details: error instanceof Error ? error.message : String(error),
      })
    }
  }

  async updateItems({ params, request, response }: HttpContext) {
    logger.info('Updating transfer order items with parameters and request data', {
      params,
      body: request.body(),
    })
    const { id } = params
    const validateId = z.uuid().safeParse(id)
    const validateRequest = UpdateTransferOrderItemsRequestSchema.safeParse(request.body())

    if (!validateId.success) {
      logger.error('Invalid transfer order ID provided for items update', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.error('Invalid transfer order items update request', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    try {
      const transferOrder = await this.transferOrders.updateTransferOrderItems(
        validateId.data,
        validateRequest.data
      )
      logger.info('Transfer order items updated successfully')
      return response.ok({ data: transferOrder })
    } catch (error: unknown) {
      logger.error('Error updating transfer order items', error)

      return response.internalServerError({
        message: 'Failed to update transfer order items',
        details: error instanceof Error ? error.message : String(error),
      })
    }
  }

  async confirm({ params, auth, request, response }: HttpContext) {
    logger.info('Confirming transfer order with request data', request.body())
    const validateId = z.uuid().safeParse(params.id)
    const validateRequest = ConfirmTransferOrderRequestSchema.safeParse(request.body())

    if (!validateId.success) {
      logger.error('Invalid transfer order ID provided for confirmation', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.error('Invalid transfer order confirmation request', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    try {
      await this.transferOrders.confirmTransferOrder(
        validateId.data,
        validateRequest.data,
        auth.user!.id
      )
      logger.info('Transfer order confirmed successfully')
      return response.ok({ message: 'Transfer order confirmed successfully' })
    } catch (error) {
      logger.error('Error confirming transfer order', error)
      return response.internalServerError({ message: 'Failed to confirm transfer order' })
    }
  }
}
