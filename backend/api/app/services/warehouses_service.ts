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
import { DateTime } from 'luxon'
import { AuthService } from '#services/auth_service'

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

    if (params?.isActive) {
      warehouses.where('isActive', params.isActive)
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
      .withScopes((scopes) => {
        scopes.ignoreDeleted()
        scopes.ignoreInactive()
      })
      .where('user_type', UserType.EMPLOYEE)
      .whereNull('warehouse_scopes.revoked_at')
      .where((query) => {
        query
          .whereNull('warehouse_scopes.expires_at')
          .orWhere('warehouse_scopes.expires_at', '>', DateTime.utc().toSQL()!)
      })
      .select('id', 'first_name', 'last_name', 'email', 'user_type', 'warehouse_scope')
      .preload('roles', (q) => q.preload('permissions'))
      .preload('warehouseScopes', (q) => {
        q.where('warehouse_id', id)
          .whereNull('revoked_at')
          .where((exp) =>
            exp.whereNull('expires_at').orWhere('expires_at', '>', DateTime.utc().toSQL()!)
          )
      })

    let combinedStaff = specificStaff

    if (includeAllScope) {
      const specificIds = specificStaff.map((s) => s.id)

      const allScopeQuery = User.query()
        .withScopes((scopes) => {
          scopes.ignoreDeleted()
          scopes.ignoreInactive()
        })
        .where('user_type', UserType.EMPLOYEE)
        .where('warehouse_scope', WarehouseScope.ALL)
        .where('isActive', true)
        .whereNotIn('user_type', [UserType.ROOT, UserType.SYSTEM_ADMIN])
        .select('id', 'first_name', 'last_name', 'email', 'user_type', 'warehouse_scope')
        .preload('roles', (q) => q.preload('permissions'))
        .preload('warehouseScopes', (q) => {
          q.where('warehouse_id', id)
            .whereNull('revoked_at')
            .where((exp) =>
              exp.whereNull('expires_at').orWhere('expires_at', '>', DateTime.utc().toSQL()!)
            )
        })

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

  async setDefault(id: string, actor?: User) {
    logger.info('WarehousesService set default called', { id })
    const warehouse = await Warehouse.findOrFail(id)

    if (warehouse.isDefault) {
      logger.warn('warehouse is already the default', { warehouse })
      return warehouse.serialize()
    }

    await db.transaction(async (trx) => {
      await Warehouse.query({ client: trx }).where('isDefault', true).update({ isDefault: false })

      warehouse.useTransaction(trx)
      warehouse.isDefault = true
      await warehouse.save()
    })

    if (actor) {
      await this.audit.log(actor, {
        event: 'warehouse.default',
        auditableType: 'Warehouse',
        auditableId: warehouse.id,
      })

      return true
    }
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
    actor: User,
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
    const affectedUserIds = new Set<string>()

    try {
      for (const member of staff) {
        const user = userMap.get(member.id)!

        if (user.userType !== UserType.EMPLOYEE) {
          throw new Exception(`User ${member.id} is not an employee`, { status: 422 })
        }

        if (user.warehouseScope === WarehouseScope.ALL) {
          const now = DateTime.utc()
          await trx.rawQuery(
            `
              INSERT INTO warehouse_scopes (
                user_id, warehouse_id, role, expires_at, revoked_at,
                assigned_by, revoked_by, created_at, updated_at
              )
              SELECT ?, warehouse.id, NULL, NULL, NULL, ?, NULL, ?, ?
              FROM warehouses AS warehouse
              WHERE warehouse.is_active = TRUE AND warehouse.deleted_at IS NULL
              ON CONFLICT (user_id, warehouse_id) DO NOTHING
            `,
            [user.id, actor.id, now.toJSDate(), now.toJSDate()]
          )

          await trx
            .from('users')
            .where('id', user.id)
            .update({ warehouse_scope: WarehouseScope.SPECIFIC })
          user.warehouseScope = WarehouseScope.SPECIFIC
          affectedUserIds.add(user.id)
        }

        if (member.action === 'add') {
          const now = DateTime.utc()
          const expiresAt = member.durationMinutes
            ? now.plus({ minutes: member.durationMinutes })
            : member.expiresAt
              ? DateTime.fromISO(member.expiresAt, { setZone: true }).toUTC()
              : null

          if (expiresAt && (!expiresAt.isValid || expiresAt <= now.plus({ minutes: 4 }))) {
            throw new Exception('Expiration must be at least 5 minutes in the future', {
              status: 422,
            })
          }
          if (expiresAt && expiresAt > now.plus({ days: 30 })) {
            throw new Exception('Temporary warehouse access cannot exceed 30 days', {
              status: 422,
            })
          }

          // Check for an existing ACTIVE scope (not revoked, not expired)
          const activeScope = await trx
            .from('warehouse_scopes')
            .where('user_id', member.id)
            .where('warehouse_id', warehouseId)
            .whereNull('revoked_at')
            .where((q) => {
              q.whereNull('expires_at').orWhere('expires_at', '>', now.toJSDate())
            })
            .first()

          if (activeScope && !member.force) {
            // Rollback and throw a 409 so the frontend can prompt for confirmation
            await trx.rollback()
            throw new Exception(
              'User already has an active scope for this warehouse. Confirming will replace it immediately.',
              { status: 409, code: 'E_SCOPE_CONFLICT' }
            )
          }

          if (activeScope && member.force) {
            // Expire the existing active scope immediately
            await trx
              .from('warehouse_scopes')
              .where('user_id', member.id)
              .where('warehouse_id', warehouseId)
              .whereNull('revoked_at')
              .where((q) => {
                q.whereNull('expires_at').orWhere('expires_at', '>', now.toJSDate())
              })
              .update({
                expires_at: now.toJSDate(),
                updated_at: now.toJSDate(),
              })
          }

          // Check for any existing row (possibly expired/revoked) to decide insert vs update
          const anyExisting = await trx
            .from('warehouse_scopes')
            .where('user_id', member.id)
            .where('warehouse_id', warehouseId)
            .first()

          const values = {
            role: member.role || null,
            expires_at: expiresAt?.toJSDate() ?? null,
            revoked_at: null,
            assigned_by: actor?.id ?? null,
            revoked_by: null,
            updated_at: now.toJSDate(),
            expiring_notification_sent_at: null,
            expired_notification_sent_at: null,
          }

          if (anyExisting) {
            await trx
              .from('warehouse_scopes')
              .where('user_id', member.id)
              .where('warehouse_id', warehouseId)
              .update(values)
          } else {
            await trx.table('warehouse_scopes').insert({
              user_id: member.id,
              warehouse_id: warehouseId,
              created_at: now.toJSDate(),
              ...values,
            })
          }
          affectedUserIds.add(member.id)
          logger.info('Staff member added to warehouse', { warehouseId, staffId: member.id })
        } else if (member.action === 'remove') {
          await trx
            .from('warehouse_scopes')
            .where('user_id', member.id)
            .where('warehouse_id', warehouseId)
            .update({
              revoked_at: DateTime.utc().toJSDate(),
              revoked_by: actor?.id ?? null,
              updated_at: DateTime.utc().toJSDate(),
            })
          affectedUserIds.add(member.id)
          logger.info('Staff member removed from warehouse', { warehouseId, staffId: member.id })
        }
      }

      await trx.commit()

      await Promise.all(
        [...affectedUserIds].map((userId) => AuthService.clearAccessContext(userId))
      )

      if (actor) {
        await this.audit.log(actor, {
          event: 'warehouse.access_updated',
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
