import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import InventoriesService from '#services/inventories_service'
import logger from '@adonisjs/core/services/logger'
import {
  InventoryIndexRequestSchema,
  InventoryWarehouseScopeSchema,
  InventoryUpdateThresholdRequestSchema,
  StockMovementIndexRequestSchema,
} from '@pentacore/validators'
import { z } from 'zod'

@inject()
export default class InventoriesController {
  constructor(protected inventories: InventoriesService) {}

  async index({ request, params, response, auth }: HttpContext) {
    logger.info('Retrieving inventory list with query parameters', request.qs())
    const requestedWarehouseScope = params.warehouse_id ?? request.input('warehouse_id')
    const validateWarehouseScope = InventoryWarehouseScopeSchema.safeParse(requestedWarehouseScope)
    const validateRequest = InventoryIndexRequestSchema.safeParse(request.qs())

    if (!validateWarehouseScope.success) {
      logger.error('Invalid warehouse scope provided', validateWarehouseScope.error)
      return response.badRequest(validateWarehouseScope.error)
    }

    if (!validateRequest.success) {
      logger.error('Invalid inventory index request parameters', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const user = auth.user!
    await user.load('warehouses')

    const inventoryData = await this.inventories.inventoryIndex(
      validateWarehouseScope.data ?? null,
      validateRequest.data,
      user
    )
    return response.ok({ data: inventoryData })
  }

  async show({ params, response }: HttpContext) {
    logger.info('Retrieving inventory details with parameters', params)
    const validateWarehouseId = z.uuid().safeParse(params.warehouse_id)
    const validateId = z.coerce.number().positive().safeParse(params.id)

    if (!validateWarehouseId.success) {
      logger.error('Invalid warehouse ID provided', validateId.error)
      return response.badRequest(validateWarehouseId.error.message)
    }

    if (!validateId.success) {
      logger.error('Invalid variation ID provided', validateId.error)
      return response.badRequest(validateId.error.message)
    }

    const inventoryDetails = await this.inventories.getInventory(
      validateWarehouseId.data,
      validateId.data
    )
    return response.ok({ data: inventoryDetails })
  }

  async showGlobal({ params, response }: HttpContext) {
    logger.info('Retrieving global inventory details for variation', params)
    const validateId = z.coerce.number().positive().safeParse(params.id)

    if (!validateId.success) {
      logger.error('Invalid variation ID provided', validateId.error)
      return response.badRequest(validateId.error.message)
    }

    const inventoryDetails = await this.inventories.getInventory(null, validateId.data)
    return response.ok({ data: inventoryDetails })
  }

  async getStockMovements({ params, request, response }: HttpContext) {
    logger.info('Retrieving stock movements for variation with ID: %d', params.id)
    const validateParams = StockMovementIndexRequestSchema.safeParse(request.qs())

    if (!validateParams.success) {
      logger.error('Invalid warehouse params provided', validateParams)
      return response.badRequest(validateParams.error)
    }

    const stockMovements = await this.inventories.getStockMovements(validateParams.data)
    return response.ok({ data: stockMovements })
  }

  async updateThreshold({ params, request, response }: HttpContext) {
    logger.info('Retrieving inventory details with parameters', params)
    const validateWarehouseId = z.uuid().safeParse(params.warehouse_id)
    const validateId = z.coerce.number().int().min(1).safeParse(params.id)
    const validateRequest = InventoryUpdateThresholdRequestSchema.safeParse(request.body())

    if (!validateWarehouseId.success) {
      logger.error('Invalid warehouse ID', validateWarehouseId.error)
      return response.badRequest(validateWarehouseId.error)
    }

    if (!validateId.success) {
      logger.error('Invalid variation ID: %o', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.info('Invalid request body for updating inventory threshold', validateRequest.error)
      return response.badRequest(validateRequest.error)
    }

    const variation = await this.inventories.updateThreshold(
      validateWarehouseId.data,
      validateId.data,
      validateRequest.data
    )
    return response.ok({ data: variation })
  }

  async toggleAvailability({ params, response }: HttpContext) {
    logger.info('Toggling availability for variation with ID: %d', params.id)
    const validateWarehouseId = z.uuid().safeParse(params.warehouse_id)
    const validateId = z.coerce.number().int().min(1).safeParse(params.id)

    if (!validateWarehouseId.success) {
      logger.error('Invalid product ID: %o', validateWarehouseId.error)
      return response.badRequest(validateWarehouseId.error)
    }

    if (!validateId.success) {
      logger.error('Invalid variation ID: %o', validateId.error)
      return response.badRequest(validateId.error)
    }

    const variation = await this.inventories.toggleAvailability(
      validateWarehouseId.data,
      validateId.data
    )
    return response.ok({ data: variation })
  }
}
