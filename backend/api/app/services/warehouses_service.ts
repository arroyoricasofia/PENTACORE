import {
  WarehouseCreateRequest,
  WarehouseIndexParams,
  WarehouseStaffRequest,
} from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import Warehouse from '#models/warehouse'
import User from '#models/user'
import { UserType, WarehouseScope } from '@pentacore/models'
import { inject } from '@adonisjs/core'
import StocksService from '#services/stocks_service'
import Variation from '#models/variation'
import db from '@adonisjs/lucid/services/db'

@inject()
export default class WarehousesService {
  constructor(protected stocks: StocksService) {}

  async getWarehouses(params?: WarehouseIndexParams) {
    logger.info('WarehousesService getWarehouses called')
    const query = Warehouse.query().withScopes((scopes) => scopes.ignoreDeleted)

    if (params?.query) {
      query.whereILike('name', `%${params.query}%`)
    }

    if (params?.status) {
      query.whereIn('status', params.status)
    }

    query.select('id', 'name', 'is_active').orderBy('created_at', 'desc')

    const warehouses = await query.paginate(params?.page ?? 1, 10)
    const response = warehouses.serialize({
      fields: {
        pick: ['id', 'name', 'is_active'],
      },
    })

    logger.info('paginated warehouses retrieved', { response })
    return response
  }

  async createWarehouse(request: WarehouseCreateRequest, address: number) {
    logger.info('creating warehouse', { request })
    const trx = await db.transaction()
    try {
      const warehouse = await Warehouse.create(
        {
          addressId: address,
          name: request.name,
          isActive: request.isActive,
        },
        { client: trx }
      )

      const variationIds = await Variation.query({ client: trx })
        .select('id')
        .then((variations) => variations.map((v) => v.id))

      logger.info('creating stock objects to initialize stocks for new warehouse', {
        warehouseId: warehouse.id,
        variationIds,
      })
      await warehouse.useTransaction(trx).related('variationStocks').attach(variationIds)
      await trx.commit()
      logger.info('warehouse created', { warehouse })
      return warehouse.serialize()
    } catch (error) {
      logger.error('failed to create warehouse', {
        error: error instanceof Error ? error.message : 'unknown error',
      })
      await trx.rollback()
      throw new Error('Failed to create warehouse')
    }
  }

  async getWarehouseById(id: string) {
    logger.info('WarehousesService getWarehouseById called', { id })
    const warehouse = await Warehouse.findOrFail(id)
    logger.info('warehouse retrieved', { warehouse })

    const staff = await warehouse
      .related('users')
      .query()
      .withScopes((scopes) => scopes.ignoreDeleted)
      .select('id', 'firstName', 'lastName', 'email')
    logger.info('warehouse staff retrieved', { staff })

    return { warehouse: warehouse, staff: staff }
  }

  async updateWarehouse(id: string, data: Partial<WarehouseCreateRequest>, address?: number) {
    logger.info('WarehousesService updateWarehouse called', { id, data })
    const warehouse = await Warehouse.findOrFail(id)
    try {
      warehouse.merge({
        name: data.name ?? warehouse.name,
        isActive: data.isActive ?? warehouse.isActive,
        addressId: address ?? warehouse.addressId,
      })
      await warehouse.save()
      logger.info('warehouse updated', { warehouse })
      return warehouse.serialize()
    } catch (error) {
      logger.error('failed to update warehouse', {
        warehouseId: id,
        error: error instanceof Error ? error.message : 'unknown error',
      })
      throw new Error('Failed to update warehouse')
    }
  }

  async deleteWarehouse(id: string) {
    logger.info('WarehousesService deleteWarehouse called', { id })
    const warehouse = await Warehouse.findOrFail(id)
    if (warehouse.deletedAt) {
      logger.warn('warehouse already deleted', { warehouse })
      return warehouse.serialize()
    }

    await warehouse.softDelete()
    logger.info('warehouse soft deleted', { warehouse })
    return warehouse.serialize()
  }

  async restoreWarehouse(id: string) {
    logger.info('WarehousesService restoreWarehouse called', { id })
    const warehouse = await Warehouse.findOrFail(id)
    if (!warehouse.deletedAt) {
      logger.warn('warehouse is not deleted, cannot restore', { warehouse })
      throw new Error('warehouse is not deleted, cannot restore')
    }

    await warehouse.restore()
    logger.info('warehouse restored', { warehouse })
    return warehouse.serialize()
  }

  async toggleWarehouseStatus(warehouseId: string) {
    logger.info('WarehousesService toggleWarehouseStatus called', { warehouseId })
    const warehouse = await Warehouse.findOrFail(warehouseId)
    logger.info('toggling warehouse status', { currentStatus: warehouse.isActive })
    warehouse.isActive = !warehouse.isActive
    await warehouse.save()
    logger.info('warehouse status toggled', { newStatus: warehouse.isActive })
    return warehouse.serialize()
  }

  async assignStaffToWarehouse(warehouseId: string, staff: WarehouseStaffRequest) {
    logger.info('WarehousesService assignStaffToWarehouse called', { warehouseId, staff })
    const warehouse = await Warehouse.findOrFail(warehouseId)

    const userIds = staff.map((s) => s.id)
    const users = await User.query().whereIn('id', userIds)

    if (users.length !== userIds.length) {
      const foundIds = users.map((u) => u.id)
      const missingIds = userIds.filter((id) => !foundIds.includes(id))
      throw Error(`Users not found: ${missingIds.join(', ')}`)
    }

    const userMap = new Map(users.map((u) => [u.id, u]))
    for (const member of staff) {
      const user = userMap.get(member.id)!

      if (user.userType !== UserType.EMPLOYEE) {
        throw Error(`User with ID ${member.id} is not a staff member`)
      }

      if (user.warehouseScope !== WarehouseScope.SPECIFIC) {
        throw Error('User already has access to all warehouses')
      }

      if (member.action === 'add') {
        await warehouse.related('users').attach([member.id])
        logger.info('Staff member added to warehouse', { warehouseId, staffId: member.id })
      } else if (member.action === 'remove') {
        await warehouse.related('users').detach([member.id])
        logger.info('Staff member removed from warehouse', { warehouseId, staffId: member.id })
      }
    }

    return warehouse.serialize()
  }
}
