import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import InventoriesService from '#services/inventories_service'
import {
  InventoryIndexRequestSchema,
  InventoryWarehouseScopeSchema,
  InventoryUpdateThresholdRequestSchema,
  StockMovementIndexRequestSchema,
} from '@pentacore/validators'
import { z } from 'zod'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class InventoriesController {
  constructor(protected inventories: InventoriesService) {}

  async index({ logger, request, params, response, auth, bouncer }: HttpContext) {
    logger.trace('Retrieving inventory list with query parameters', request.qs())
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.INVENTORY_READ)
    const requestedWarehouseScope = params.warehouse_id ?? request.input('warehouse_id')
    const validateWarehouseScope = InventoryWarehouseScopeSchema.safeParse(requestedWarehouseScope)
    const qs = request.qs()
    const validateRequest = InventoryIndexRequestSchema.safeParse(qs)

    if (!validateWarehouseScope.success) {
      logger.warn('Invalid warehouse scope provided', validateWarehouseScope.error)
      return response.badRequest(validateWarehouseScope.error)
    }

    if (!validateRequest.success) {
      logger.warn('Invalid inventory index request parameters', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    logger.info('Parsed inventory index request parameters', {
      hasMovement: validateRequest.data.hasMovement,
      rawHasMovement: qs['has_movement'],
      page: validateRequest.data.page,
      pageSize: validateRequest.data.pageSize,
    })

    const user = auth.user!
    await user.load('warehouses')

    const inventoryData = await this.inventories.inventoryIndex(
      validateWarehouseScope.data ?? null,
      validateRequest.data,
      user
    )
    return response.ok({ data: inventoryData })
  }

  async show({ logger, params, request, response, bouncer }: HttpContext) {
    logger.trace('Retrieving inventory details with parameters', params)
    await bouncer
      .with(UnifiedPolicy)
      .authorize('warehouseAction', params.warehouse_id, PermissionAction.INVENTORY_READ)
    const validateWarehouseId = z.uuid().safeParse(params.warehouse_id)
    const validateId = z.coerce.number().positive().safeParse(params.id)
    const supplierId = request.input('supplierId') ?? request.input('supplier_id') ?? null

    if (!validateWarehouseId.success) {
      logger.warn('Invalid warehouse ID provided', validateId.error)
      return response.badRequest(validateWarehouseId.error.message)
    }

    if (!validateId.success) {
      logger.warn('Invalid variation ID provided', validateId.error)
      return response.badRequest(validateId.error.message)
    }

    const inventoryDetails = await this.inventories.getInventory(
      validateWarehouseId.data,
      validateId.data,
      supplierId
    )
    return response.ok({ data: inventoryDetails })
  }

  async showGlobal({ logger, params, request, response, bouncer }: HttpContext) {
    logger.trace('Retrieving global inventory details for variation', params)
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.INVENTORY_READ)
    const validateId = z.coerce.number().positive().safeParse(params.id)
    const supplierId = request.input('supplierId') ?? request.input('supplier_id') ?? null

    if (!validateId.success) {
      logger.warn('Invalid variation ID provided', validateId.error)
      return response.badRequest(validateId.error.message)
    }

    const inventoryDetails = await this.inventories.getInventory(null, validateId.data, supplierId)
    return response.ok({ data: inventoryDetails })
  }

  async getStockMovements({ logger, params, request, response, bouncer }: HttpContext) {
    logger.trace('Retrieving stock movements for variation with ID: %d', params.id)
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.INVENTORY_READ)
    const validateParams = StockMovementIndexRequestSchema.safeParse(request.qs())

    if (!validateParams.success) {
      logger.warn('Invalid warehouse params provided', validateParams)
      return response.badRequest(validateParams.error)
    }

    const stockMovements = await this.inventories.getStockMovements(validateParams.data)
    return response.ok({ data: stockMovements })
  }

  async updateThreshold({ logger, params, request, response, bouncer }: HttpContext) {
    logger.trace('Retrieving inventory details with parameters', params)
    await bouncer
      .with(UnifiedPolicy)
      .authorize('warehouseAction', params.warehouse_id, PermissionAction.INVENTORY_UPDATE)
    const validateWarehouseId = z.uuid().safeParse(params.warehouse_id)
    const validateId = z.coerce.number().int().min(1).safeParse(params.id)
    const validateRequest = InventoryUpdateThresholdRequestSchema.safeParse(request.body())

    if (!validateWarehouseId.success) {
      logger.warn('Invalid warehouse ID', validateWarehouseId.error)
      return response.badRequest(validateWarehouseId.error)
    }

    if (!validateId.success) {
      logger.warn('Invalid variation ID: %o', validateId.error)
      return response.badRequest(validateId.error)
    }

    if (!validateRequest.success) {
      logger.warn(
        'Invalid request body for updating inventory threshold',
        validateRequest.error.message
      )
      return response.badRequest(validateRequest.error.message)
    }

    const variation = await this.inventories.updateThreshold(
      validateWarehouseId.data,
      validateId.data,
      validateRequest.data
    )
    return response.ok({ data: variation })
  }

  async toggleAvailability({ logger, params, response, bouncer }: HttpContext) {
    logger.trace('Toggling availability for variation with ID: %d', params.id)
    await bouncer
      .with(UnifiedPolicy)
      .authorize('warehouseAction', params.warehouse_id, PermissionAction.INVENTORY_UPDATE)
    const validateWarehouseId = z.uuid().safeParse(params.warehouse_id)
    const validateId = z.coerce.number().int().min(1).safeParse(params.id)

    if (!validateWarehouseId.success) {
      logger.warn('Invalid product ID: %o', validateWarehouseId.error)
      return response.badRequest(validateWarehouseId.error)
    }

    if (!validateId.success) {
      logger.warn('Invalid variation ID: %o', validateId.error)
      return response.badRequest(validateId.error)
    }

    const variation = await this.inventories.toggleAvailability(
      validateWarehouseId.data,
      validateId.data
    )
    return response.ok({ data: variation })
  }

  async snapshotDates({ logger, request, params, response, auth, bouncer }: HttpContext) {
    logger.trace('Retrieving available inventory snapshot dates', request.qs())
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.INVENTORY_READ)

    const requestedWarehouseScope = params.warehouse_id ?? request.input('warehouse_id')
    const validateWarehouseScope = InventoryWarehouseScopeSchema.safeParse(requestedWarehouseScope)

    if (!validateWarehouseScope.success) {
      logger.warn(
        'Invalid warehouse scope provided for snapshot dates',
        validateWarehouseScope.error
      )
      return response.badRequest(validateWarehouseScope.error)
    }

    const user = auth.user!
    await user.load('warehouses')

    const result = await this.inventories.getSnapshotDates(
      validateWarehouseScope.data ?? null,
      user
    )
    return response.ok({ data: result })
  }

  async categorySummary({ logger, request, params, response, auth, bouncer }: HttpContext) {
    logger.trace('Retrieving inventory category summary', request.qs())
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.INVENTORY_READ)

    const requestedWarehouseScope = params.warehouse_id ?? request.input('warehouse_id')
    const validateWarehouseScope = InventoryWarehouseScopeSchema.safeParse(requestedWarehouseScope)
    const validateRequest = InventoryIndexRequestSchema.safeParse(request.qs())

    if (!validateWarehouseScope.success) {
      logger.warn(
        'Invalid warehouse scope provided for category summary',
        validateWarehouseScope.error
      )
      return response.badRequest(validateWarehouseScope.error)
    }

    if (!validateRequest.success) {
      logger.warn('Invalid inventory index request parameters', validateRequest.error.message)
      return response.badRequest(validateRequest.error.message)
    }

    const user = auth.user!
    await user.load('warehouses')

    const result = await this.inventories.getCategorySummary(
      validateWarehouseScope.data ?? null,
      validateRequest.data,
      user
    )
    return response.ok({ data: result })
  }
}
