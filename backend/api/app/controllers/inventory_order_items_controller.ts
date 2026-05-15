import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import InventoryOrderItemsService from '#services/inventory_order_items_service'
import { z } from 'zod'
import {
  InventoryOrderItemRequestSchema,
  UpdateInventoryOrderItemRequestSchema,
} from '@pentacore/validators'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class InventoryOrderItemsController {
  constructor(protected inventoryOrderItems: InventoryOrderItemsService) {}

  async store({ logger, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.RECEIVING_MANAGE)
    logger.trace('Adding new item to inventory order with parameters and request data', {
      params,
      body: request.body(),
    })
    const { inventoryOrderId } = request.param('inventory_order_id')
    const validateInventoryOrderId = z.uuid().safeParse(inventoryOrderId)
    const validateRequest = InventoryOrderItemRequestSchema.safeParse(request.body())

    if (!validateInventoryOrderId.success) {
      logger.warn(
        'Invalid inventory order ID provided for adding item',
        validateInventoryOrderId.error
      )
      return response.badRequest(validateInventoryOrderId.error)
    }

    if (!validateRequest.success) {
      logger.warn(
        'Invalid request data for adding item to inventory order',
        validateRequest.error.message
      )
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const item = await this.inventoryOrderItems.addItem(inventoryOrderId, validateRequest.data)
      logger.info('Inventory order item added successfully', item)
      return response.ok({ data: item })
    } catch (error) {
      logger.error('Error adding item to inventory order', error)
      return response.internalServerError({ message: 'Failed to add item to inventory order' })
    }
  }

  async update({ logger, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.RECEIVING_MANAGE)
    logger.trace('Updating inventory order item with parameters and request data', {
      params,
      body: request.body(),
    })
    const { inventoryOrderId } = request.param('inventory_order_id')
    const validateInventoryOrderId = z.uuid().safeParse(inventoryOrderId)
    const validateRequest = UpdateInventoryOrderItemRequestSchema.safeParse(request.body())

    if (!validateInventoryOrderId.success) {
      logger.warn(
        'Invalid inventory order ID provided for updating item',
        validateInventoryOrderId.error
      )
      return response.badRequest(validateInventoryOrderId.error)
    }

    if (!validateRequest.success) {
      logger.warn(
        'Invalid request data for updating inventory order item',
        validateRequest.error.message
      )
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const item = await this.inventoryOrderItems.updateItem(inventoryOrderId, validateRequest.data)
      logger.info('Inventory order item updated successfully', item)
      return response.ok({ data: item })
    } catch (error) {
      logger.error('Error updating inventory order item', error)
      return response.internalServerError({ message: 'Failed to update inventory order item' })
    }
  }

  async destroy({ logger, params, request, response, bouncer }: HttpContext) {
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.RECEIVING_MANAGE)
    logger.trace('Deleting inventory order item with parameters', params)
    const inventoryOrderId = request.param('inventory_order_id')
    const itemId = request.param('id')
    const validateInventoryOrderId = z.uuid().safeParse(inventoryOrderId)
    const validateItemId = z.uuid().safeParse(itemId)

    if (!validateInventoryOrderId.success) {
      logger.warn(
        'Invalid inventory order ID provided for deleting item',
        validateInventoryOrderId.error
      )
      return response.badRequest(validateInventoryOrderId.error)
    }

    if (!validateItemId.success) {
      logger.warn(
        'Invalid item ID provided for deleting inventory order item',
        validateItemId.error
      )
      return response.badRequest(validateItemId.error)
    }

    try {
      await this.inventoryOrderItems.deleteItem(inventoryOrderId, itemId)
      logger.info('Inventory order item deleted successfully')
      return response.ok({ message: 'Inventory order item deleted successfully' })
    } catch (error) {
      logger.error('Error deleting inventory order item', error)
      return response.internalServerError({ message: 'Failed to delete inventory order item' })
    }
  }
}
