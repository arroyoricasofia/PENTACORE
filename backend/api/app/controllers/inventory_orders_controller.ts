import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import logger from '@adonisjs/core/services/logger'
import { InventoryOrderIndexRequestSchema } from '@pentacore/validators'
import InventoryOrdersService from '#services/inventory_orders_service'
import { z } from 'zod'

@inject()
export default class InventoryOrdersController {
  constructor(protected inventoryOrders: InventoryOrdersService) {}

  async index({ request, response, auth }: HttpContext) {
    logger.info('Fetching inventory orders with query parameters', request.qs())
    const validateRequest = InventoryOrderIndexRequestSchema.safeParse(request.qs())

    if (!validateRequest.success) {
      logger.error('Invalid inventory order index request parameters', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const user = auth.user!
    await user.load('warehouses')

    const [inventoryOrders, pendingCount] = await Promise.all([
      this.inventoryOrders.inventoryOrdersIndex(validateRequest.data, user),
      this.inventoryOrders.getPendingCount(user),
    ])

    const serialized = inventoryOrders.toJSON()
    return response.ok({
      orders: serialized.data,
      meta: serialized.meta,
      summary: { pendingCount },
    })
  }

  async show({ params, response }: HttpContext) {
    logger.info('Retrieving inventory order details with parameters', params)
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.error('Invalid inventory order ID provided', validateId.error)
      return response.badRequest(validateId.error)
    }

    const inventoryOrderDetails = await this.inventoryOrders.getInventoryOrder(params.id)

    if (!inventoryOrderDetails) {
      logger.warn('Inventory order not found with ID', { inventoryOrderId: params.id })
      return response.notFound({ message: 'Inventory order not found' })
    }

    return response.ok({ data: inventoryOrderDetails })
  }

  async destroy({ params, response }: HttpContext) {
    logger.info('Cancelling inventory order with parameters,', params)
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.error('Invalid inventory order ID provided for cancellation', validateId.error)
      return response.badRequest(validateId.error)
    }

    try {
      await this.inventoryOrders.deleteInventoryOrder(params.id)
      logger.info('Inventory order cancelled successfully', { inventoryOrderId: params.id })
      return response.ok({ message: 'Inventory order cancelled successfully' })
    } catch (error) {
      logger.error('Error cancelling inventory order', error)
      return response.internalServerError({ message: 'Failed to cancel inventory order' })
    }
  }
}
