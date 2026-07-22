import {
  WarehouseCreateRequest,
  WarehouseIndexParams,
  WarehouseStaffRequest,
} from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import Warehouse from '#models/warehouse'
import User from '#models/user'
import { UserType, ProductType, WarehouseScope } from '@pentacore/models'
import { inject } from '@adonisjs/core'
import { Exception } from '@adonisjs/core/exceptions'
import StocksService from '#services/stocks_service'
import Variation from '#models/variation'
import db from '@adonisjs/lucid/services/db'
import AuditService from '#services/audit_service'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export default class WarehousesService {
  constructor(
    protected stocks: StocksService,
    protected audit: AuditService
  ) {}

  async getWarehouses(params?: WarehouseIndexParams) {
    logger.info('WarehousesService getWarehouses called')
    const warehouses = Warehouse.query()
      .withScopes((scopes) => scopes.ignoreDeleted)
      .withCount('releaseForms', (query) => {
        query.as('releases_count')
      })

    if (params?.query) {
      warehouses.whereILike('name', `%${params.query}%`)
    }

    if (params?.status) {
      warehouses.whereIn('status', params.status)
    }

    const columns: string[] = ['id', 'name', 'is_active']
    if (params?.withAddress) {
      columns.push('address_id')
      warehouses.preload('address', (q) => q.preload('country'))
    }

    warehouses.select(...columns).orderBy('created_at', 'desc')

    const records = await warehouses
    logger.info('warehouses retrieved', { count: records.length })
    return records.map((warehouse) => {
      const data = warehouse.serialize()
      return {
        ...data,
        releases_count: Number(warehouse.$extras.releases_count || 0),
      }
    })
  }

  async createWarehouse(
    request: WarehouseCreateRequest,
    address: string,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('creating warehouse', { request })

    const existingWarehouse = await Warehouse.query().where('name', request.name).first()
    if (existingWarehouse) {
      logger.warn('Warehouse with this name already exists', { name: request.name })
      throw new Exception('A warehouse with this name already exists', { status: 409 })
    }

    const trx = await db.transaction()
    try {
      const warehouse = await Warehouse.create(
        {
          addressId: address,
          name: request.name,
          isActive: Boolean(request.isActive),
        },
        { client: trx }
      )

      logger.info('fetching variations to initialize stocks', { warehouseId: warehouse.id })
      const variations = await Variation.query({ client: trx })
        .preload('product', (q) => q.select('type'))
        .select('id', 'productId')

      logger.info('attaching variations to warehouse stocks', {
        warehouseId: warehouse.id,
        count: variations.length,
      })

      if (variations.length > 0) {
        const attachPayload: Record<number, { is_active: boolean }> = {}
        for (const variation of variations) {
          attachPayload[variation.id] = {
            is_active: variation.product.type === ProductType.SLOW,
          }
        }

        const variationIds = Object.keys(attachPayload).map(Number)

        // Chunk the variation IDs to prevent potential crashes or timeouts with many variations
        const chunkSize = 100
        for (let i = 0; i < variationIds.length; i += chunkSize) {
          const chunkIds = variationIds.slice(i, i + chunkSize)

          const chunkPayload: Record<number, { is_active: boolean }> = {}
          for (const id of chunkIds) {
            chunkPayload[id] = attachPayload[id]
          }

          logger.info('attaching variations chunk to warehouse stocks', {
            warehouseId: warehouse.id,
            chunkSize: chunkIds.length,
            offset: i,
          })
          await warehouse.useTransaction(trx).related('variationStocks').attach(chunkPayload)
        }
      }

      await trx.commit()
      logger.info('warehouse created successfully', { warehouseId: warehouse.id })

      if (actor) {
        await this.audit.log(actor, {
          event: 'warehouse.created',
          auditableType: 'Warehouse',
          auditableId: warehouse.id,
          newValues: warehouse.toJSON(),
          ctx,
        })
      }

      return warehouse.serialize()
    } catch (error) {
      logger.error('failed to create warehouse', {
        error: error instanceof Error ? error.stack : error,
      })
      await trx.rollback()
      if (error instanceof Exception) {
        throw error
      }
      throw new Error(
        `Failed to create warehouse: ${error instanceof Error ? error.message : 'Unknown error'}`
      )
    }
  }

  async getWarehouseById(id: string, includeAllScope = false) {
    logger.info('WarehousesService getWarehouseById called', { id, includeAllScope })
    const warehouse = await Warehouse.query()
      .where('id', id)
      .preload('address', (query) => {
        query.preload('country')
      })
      .firstOrFail()

    logger.info('warehouse retrieved', { warehouseId: warehouse.id })

    const specificStaff = await warehouse
      .related('users')
      .query()
      .withScopes((scopes) => scopes.ignoreDeleted)
      .where('user_type', UserType.EMPLOYEE)
      .select('id', 'firstName', 'lastName', 'email', 'userType')
      .preload('roles')

    let combinedStaff = specificStaff

    if (includeAllScope) {
      const specificIds = specificStaff.map((s) => s.id)

      const allScopeQuery = User.query()
        .withScopes((scopes) => scopes.ignoreDeleted)
        .where('user_type', UserType.EMPLOYEE)
        .where('warehouse_scope', WarehouseScope.ALL)
        .whereNotIn('user_type', [UserType.ROOT, UserType.SYSTEM_ADMIN])
        .select('id', 'firstName', 'lastName', 'email', 'userType')
        .preload('roles')

      if (specificIds.length > 0) {
        allScopeQuery.whereNotIn('id', specificIds)
      }

      const allScopeStaff = await allScopeQuery
      combinedStaff = [...specificStaff, ...allScopeStaff]
    }

    logger.info('warehouse staff retrieved', { count: combinedStaff.length })

    return { warehouse, staff: combinedStaff }
  }

  async getWarehousesForFulfillment() {
    logger.info('WarehousesService getWarehousesForFulfillment called')
    const warehouses = await Warehouse.query()
      .withScopes((scopes) => scopes.ignoreDeleted)
      .preload('address', (q) => q.preload('country'))
      .orderBy('name', 'asc')

    logger.info('fulfillment warehouses retrieved', { count: warehouses.length })
    return warehouses.map((w) => w.serialize())
  }

  async updateWarehouse(
    id: string,
    data: Partial<WarehouseCreateRequest>,
    address?: string,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('WarehousesService updateWarehouse called', { id, data })
    const warehouse = await Warehouse.findOrFail(id)
    const oldValues = warehouse.toJSON()
    try {
      warehouse.merge({
        name: data.name ?? warehouse.name,
        isActive: data.isActive ?? warehouse.isActive,
        addressId: address ?? warehouse.addressId,
      })
      await warehouse.save()
      logger.info('warehouse updated', { warehouse })

      if (actor) {
        await this.audit.log(actor, {
          event: 'warehouse.updated',
          auditableType: 'Warehouse',
          auditableId: warehouse.id,
          oldValues,
          newValues: warehouse.toJSON(),
          ctx,
        })
      }

      return warehouse.serialize()
    } catch (error) {
      logger.error('failed to update warehouse', {
        warehouseId: id,
        error: error instanceof Error ? error.message : 'unknown error',
      })
      throw new Error('Failed to update warehouse')
    }
  }

  async deleteWarehouse(id: string, actor?: User, ctx?: HttpContext) {
    logger.info('WarehousesService deleteWarehouse called', { id })
    const warehouse = await Warehouse.findOrFail(id)
    if (warehouse.deletedAt) {
      logger.warn('warehouse already deleted', { warehouse })
      return warehouse.serialize()
    }

    const oldValues = warehouse.toJSON()
    await warehouse.softDelete()
    logger.info('warehouse soft deleted', { warehouse })

    if (actor) {
      await this.audit.log(actor, {
        event: 'warehouse.deleted',
        auditableType: 'Warehouse',
        auditableId: warehouse.id,
        oldValues,
        ctx,
      })
    }

    return warehouse.serialize()
  }

  async restoreWarehouse(id: string, actor?: User, ctx?: HttpContext) {
    logger.info('WarehousesService restoreWarehouse called', { id })
    const warehouse = await Warehouse.findOrFail(id)
    if (!warehouse.deletedAt) {
      logger.warn('warehouse is not deleted, cannot restore', { warehouse })
      throw new Error('warehouse is not deleted, cannot restore')
    }

    const oldValues = warehouse.toJSON()
    await warehouse.restore()
    logger.info('warehouse restored', { warehouse })

    if (actor) {
      await this.audit.log(actor, {
        event: 'warehouse.restored',
        auditableType: 'Warehouse',
        auditableId: warehouse.id,
        oldValues,
        newValues: warehouse.toJSON(),
        ctx,
      })
    }

    return warehouse.serialize()
  }

  async toggleWarehouseStatus(warehouseId: string, actor?: User, ctx?: HttpContext) {
    logger.info('WarehousesService toggleWarehouseStatus called', { warehouseId })
    const warehouse = await Warehouse.findOrFail(warehouseId)
    const oldValues = warehouse.toJSON()
    logger.info('toggling warehouse status', { currentStatus: warehouse.isActive })
    warehouse.isActive = !warehouse.isActive
    await warehouse.save()
    logger.info('warehouse status toggled', { newStatus: warehouse.isActive })

    if (actor) {
      await this.audit.log(actor, {
        event: 'warehouse.status_toggled',
        auditableType: 'Warehouse',
        auditableId: warehouse.id,
        oldValues,
        newValues: warehouse.toJSON(),
        ctx,
      })
    }

    return warehouse.serialize()
  }

  async assignStaffToWarehouse(
    warehouseId: string,
    staff: WarehouseStaffRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    console.log('Assign staff payload:', JSON.stringify(staff, null, 2))
    logger.info('WarehousesService assignStaffToWarehouse called', { warehouseId, staff })
    const warehouse = await Warehouse.findOrFail(warehouseId)

    const userIds = Array.from(new Set(staff.map((s) => s.id)))
    const users = await User.query().whereIn('id', userIds)

    if (users.length !== userIds.length) {
      const foundIds = users.map((u) => u.id)
      const missingIds = userIds.filter((id) => !foundIds.includes(id))
      throw Error(`Users not found: ${missingIds.join(', ')}`)
    }

    const userMap = new Map(users.map((u) => [u.id, u]))
    const trx = await db.transaction()

    try {
      for (const member of staff) {
        const user = userMap.get(member.id)!

        if (user.userType !== UserType.EMPLOYEE && user.userType !== UserType.ROOT) {
          logger.warn(
            `Skipping warehouse assignment: User with ID ${member.id} is not a staff member`,
            {
              userType: user.userType,
            }
          )
          continue
        }

        if (member.action === 'add') {
          // Check if already attached to avoid unique constraint violations
          const exists = await warehouse
            .useTransaction(trx)
            .related('users')
            .query()
            .where('user_id', member.id)
            .first()

          if (!exists) {
            await warehouse
              .useTransaction(trx)
              .related('users')
              .attach({
                [member.id]: {
                  role: member.role || null,
                },
              })
            logger.info('Staff member added to warehouse', { warehouseId, staffId: member.id })
          }
        } else if (member.action === 'remove') {
          await warehouse.useTransaction(trx).related('users').detach([member.id])
          logger.info('Staff member removed from warehouse', { warehouseId, staffId: member.id })
        }
      }

      await trx.commit()

      if (actor) {
        await this.audit.log(actor, {
          event: 'warehouse.staff_updated',
          auditableType: 'Warehouse',
          auditableId: warehouse.id,
          newValues: { staff },
          ctx,
        })
      }

      return warehouse.serialize()
    } catch (error) {
      await trx.rollback()
      logger.error('failed to assign staff to warehouse', {
        warehouseId,
        error: error instanceof Error ? error.stack : error,
      })
      throw error
    }
  }

  async getWarehousesForStaffUser(userId: string) {
    logger.info('WarehousesService getWarehousesForStaffUser called', { userId })

    const user = await User.query()
      .where('id', userId)
      .preload('warehouses', (query) => {
        query.withScopes((scopes) => scopes.ignoreDeleted)
      })
      .firstOrFail()

    logger.info('staff warehouses retrieved', { count: user.warehouses.length })
    return user.warehouses.map((w) => w.serialize())
  }

  async isUserAssignedToWarehouse(warehouseId: string, userId: string): Promise<boolean> {
    const exists = await db
      .from('warehouse_scopes')
      .where('warehouse_id', warehouseId)
      .where('user_id', userId)
      .first()
    return !!exists
  }
}
