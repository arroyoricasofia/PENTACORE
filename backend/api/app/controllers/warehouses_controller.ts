import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import WarehousesService from '#services/warehouses_service'
import {
  UuidSchema,
  WarehouseCreateRequestSchema,
  WarehouseIndexParamsSchema,
  WarehouseShowParamsSchema,
  WarehouseStaffRequestSchema,
  WarehouseUpdateRequestSchema,
  type AddressDto,
} from '@pentacore/validators'
import { AddressService } from '#services/address_service'
import Country from '#models/country'
import UnifiedPolicy from '#policies/unified_policy'
import { PermissionAction } from '@pentacore/models'

@inject()
export default class WarehousesController {
  constructor(
    protected warehouses: WarehousesService,
    protected address: AddressService
  ) {}

  private async resolveWarehouseCountryId(countryId?: number): Promise<number> {
    if (countryId) {
      return countryId
    }

    const philippines = await Country.query()
      .whereRaw('LOWER(country_code) = ?', ['ph'])
      .orWhereRaw('LOWER(name) = ?', ['philippines'])
      .first()

    if (!philippines) {
      throw new Error('Default country Philippines is not configured')
    }

    return philippines.id
  }

  async index({ logger, request, response, bouncer }: HttpContext) {
    logger.trace('WarehousesController index called', { request })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.WAREHOUSE_READ)
    const validateParams = WarehouseIndexParamsSchema.safeParse(request.qs())

    if (!validateParams.success) {
      logger.warn('Invalid parameters for WarehousesController index', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    const warehouses = await this.warehouses.getWarehouses(validateParams.data)
    console.log('WarehousesController: index response', { data: warehouses })
    return response.ok({ data: warehouses })
  }

  async forFulfillment({ logger, response, bouncer }: HttpContext) {
    logger.trace('WarehousesController forFulfillment called')
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.ORDER_UPDATE)
    const warehouses = await this.warehouses.getWarehousesForFulfillment()
    return response.ok({ data: warehouses })
  }

  async store({ logger, request, response, bouncer }: HttpContext) {
    logger.trace('WarehousesController store called', { request })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.WAREHOUSE_MANAGE)
    const validateRequest = WarehouseCreateRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.warn(
        'Invalid parameters for WarehousesController store',
        validateRequest.error.message
      )
      return response.badRequest(validateRequest.error.message)
    }

    logger.trace('Creating warehouse address')

    const countryId = await this.resolveWarehouseCountryId(validateRequest.data.address.countryId)
    const addressPayload: AddressDto = {
      ...validateRequest.data.address,
      countryId,
    }

    const address = await this.address.createAddress(addressPayload)

    const warehouse = await this.warehouses.createWarehouse(validateRequest.data, address.id)
    return response.ok(warehouse)
  }

  async show({ logger, params, request, response, bouncer }: HttpContext) {
    logger.trace('WarehousesController show called', { params })
    const validateId = UuidSchema.safeParse(params)

    if (!validateId.success) {
      logger.warn('Invalid parameters for WarehousesController show', validateId.error)
      return response.badRequest(validateId.error)
    }

    await bouncer
      .with(UnifiedPolicy)
      .authorize('warehouseAction', validateId.data.id, PermissionAction.WAREHOUSE_READ)

    const validateParams = WarehouseShowParamsSchema.safeParse(request.qs())
    if (!validateParams.success) {
      logger.warn('Invalid parameters for WarehousesController show', validateParams.error)
      return response.badRequest(validateParams.error)
    }

    const warehouse = await this.warehouses.getWarehouseById(
      validateId.data.id,
      validateParams.data.includeAllScope
    )
    return response.ok({ data: warehouse })
  }

  async update({ logger, params, request, response, bouncer }: HttpContext) {
    logger.trace('WarehousesController update called', { params, request })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.WAREHOUSE_MANAGE)
    const validateId = UuidSchema.safeParse(params)

    if (!validateId.success) {
      logger.warn('Invalid parameters for WarehousesController show', validateId.error)
      return response.badRequest(validateId.error)
    }

    const validateRequest = WarehouseUpdateRequestSchema.safeParse(request.body())
    if (!validateRequest.success) {
      logger.warn(
        'Invalid parameters for WarehousesController update',
        validateRequest.error.message
      )
      return response.badRequest(validateRequest.error.message)
    }

    let address = null

    if (validateRequest.data.address) {
      logger.trace('Creating new warehouse address')
      const countryId = await this.resolveWarehouseCountryId(validateRequest.data.address.countryId)
      const addressPayload: AddressDto = {
        ...validateRequest.data.address,
        countryId,
      }
      address = await this.address.createAddress(addressPayload)
    }

    const warehouse = await this.warehouses.updateWarehouse(
      params.id,
      validateRequest.data,
      address ? address.id : undefined
    )

    logger.trace('Warehouse updated successfully', { warehouse })
    return response.ok(warehouse)
  }

  async destroy({ logger, params, response, bouncer }: HttpContext) {
    logger.trace('WarehousesController destroy called', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.WAREHOUSE_MANAGE)
    const validateId = UuidSchema.safeParse(params)
    if (!validateId.success) {
      logger.warn('Invalid parameters for WarehousesController destroy', validateId.error)
      return response.badRequest(validateId.error)
    }

    await this.warehouses.deleteWarehouse(params.id)
    logger.trace('Warehouse deleted successfully', { warehouseId: params.id })

    return response.noContent()
  }

  async restore({ logger, params, response, bouncer }: HttpContext) {
    logger.trace('WarehousesController restore called', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.WAREHOUSE_MANAGE)
    const validateId = UuidSchema.safeParse(params)
    if (!validateId.success) {
      logger.warn('Invalid parameters for WarehousesController restore', validateId.error)
      return response.badRequest(validateId.error)
    }

    const warehouse = await this.warehouses.restoreWarehouse(params.id)
    logger.trace('Warehouse restored successfully', { warehouse })

    return response.noContent()
  }

  async toggleStatus({ logger, params, response, bouncer }: HttpContext) {
    logger.trace('WarehousesController toggleStatus called', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.WAREHOUSE_MANAGE)
    const validateId = UuidSchema.safeParse(params)

    if (!validateId.success) {
      logger.warn('Invalid parameters for WarehousesController toggleStatus', validateId.error)
      return response.badRequest(validateId.error)
    }

    const warehouse = await this.warehouses.toggleWarehouseStatus(params.id)
    logger.trace('Warehouse status toggled successfully', { warehouse })

    return response.ok(warehouse)
  }

  async assignStaff(ctx: HttpContext) {
    const { logger, params, request, response, bouncer, auth } = ctx
    logger.trace('WarehousesController assignStaff called', { params })
    await bouncer.with(UnifiedPolicy).authorize('systemAdminOnly')
    const validateId = UuidSchema.safeParse(params)
    if (!validateId.success) {
      logger.warn('Invalid parameters for WarehousesController assignStaff', validateId.error)
      return response.badRequest(validateId.error)
    }

    const validateRequest = WarehouseStaffRequestSchema.safeParse(request.body())
    if (!validateRequest.success) {
      logger.warn(
        'Invalid parameters for WarehousesController assignStaff',
        validateRequest.error.message
      )
      return response.badRequest(validateRequest.error.message)
    }

    try {
      const result = await this.warehouses.assignStaffToWarehouse(
        params.id,
        validateRequest.data,
        auth.user!,
        ctx
      )
      logger.trace('Warehouse staff assignment updated successfully', { result })
      return response.ok(result)
    } catch (error: any) {
      if (error?.code === 'E_SCOPE_CONFLICT' || error?.status === 409) {
        logger.warn('Warehouse scope conflict detected', {
          warehouseId: params.id,
          message: error.message,
        })
        return response.conflict({
          conflict: true,
          message: error.message,
        })
      }
      throw error
    }
  }

  async myWarehouses({ logger, response, auth }: HttpContext) {
    logger.trace('WarehousesController myWarehouses called')
    const user = auth.getUserOrFail()
    const warehouses = await this.warehouses.getWarehousesForStaffUser(user.id)
    return response.ok({ data: warehouses })
  }

  async setDefault({ logger, params, response, bouncer, auth }: HttpContext) {
    logger.trace('Warehouse set default called', { params })
    await bouncer.with(UnifiedPolicy).authorize('action', PermissionAction.WAREHOUSE_MANAGE)
    const validateId = UuidSchema.safeParse(params)
    if (!validateId.success) {
      logger.warn('Invalid parameters for warehouse set default', validateId.error)
      return response.badRequest(validateId.error)
    }

    await this.warehouses.setDefault(params.id, auth.user!)
    logger.trace('Default warehouse set successfully', { warehouseId: params.id })

    return response.noContent()
  }
}
