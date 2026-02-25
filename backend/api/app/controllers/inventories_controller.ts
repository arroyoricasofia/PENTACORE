import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import InventoriesService from '#services/inventories_service'
import logger from '@adonisjs/core/services/logger'
import { InventoryIndexRequestSchema } from '@pentacore/validators/inventory/inventory_index_params.validator.js'
import { z } from 'zod'

@inject()
export default class InventoriesController {
  constructor(protected inventories: InventoriesService) {}

  async index({ request, params, response }: HttpContext) {
    logger.info('Retrieving inventory list with query parameters', request.qs())
    const validateId = z.coerce.number().positive().safeParse(params)
    const validateRequest = InventoryIndexRequestSchema.safeParse(request.qs())

    if (!validateId.success) {
      logger.error('Invalid warehouse ID provided', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.error('Invalid inventory index request parameters', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const inventoryData = await this.inventories.inventoryIndex(
      params.warehouseId,
      validateRequest.data
    )
    return response.ok({ data: inventoryData })
  }

  async show({ params, response }: HttpContext) {
    logger.info('Retrieving inventory details with parameters', params)
    const validateId = z.coerce.number().positive().safeParse(params)

    if (!validateId.success) {
      logger.error('Invalid warehouse ID or variation ID provided', validateId.error)
      return response.badRequest(validateId.error)
    }

    const inventoryDetails = await this.inventories.getInventory(
      params.warehouseId,
      params.variationId
    )
    return response.ok({ data: inventoryDetails })
  }
}
