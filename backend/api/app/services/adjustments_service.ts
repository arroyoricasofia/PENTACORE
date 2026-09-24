import { DateTime } from 'luxon'
import {
  AdjustmentCreateRequest,
  AdjustmentIndexRequest,
  AdjustmentUpdateInfoRequest,
} from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import Adjustment from '#models/adjustment'
import db from '@adonisjs/lucid/services/db'
import StocksService from '#services/stocks_service'
import { inject } from '@adonisjs/core'
import {
  AdjustmentStatus,
  FileResourceType,
  StockMovementReference,
  StockMovementTransaction,
  SupplyType,
  WarehouseScope,
} from '@pentacore/models'
import User from '#models/user'
import AuditService from '#services/audit_service'
import type { HttpContext } from '@adonisjs/core/http'
import File from '#models/file'
import { FilesService } from '#services/files_service'

@inject()
export default class AdjustmentsService {
  constructor(
    protected stocks: StocksService,
    protected audit: AuditService,
    protected filesService: FilesService
  ) {}

  async adjustmentsIndex(request: AdjustmentIndexRequest, user: User) {
    logger.info('Fetching adjustments with filters', { filters: request, userId: user.id })
    const query = Adjustment.query()

    const isRestricted = user.warehouseScope === WarehouseScope.SPECIFIC
    const allowedIds = (((user as any).warehouses as { id: string }[]) ?? []).map((w) => w.id)

    if (isRestricted) {
      if (request.warehouseId) {
        if (!allowedIds.includes(request.warehouseId)) {
          throw new Error('Access denied to requested warehouse')
        }
        query.where('warehouse_id', request.warehouseId)
      } else {
        query.whereIn('warehouse_id', allowedIds)
      }
    } else if (request.warehouseId) {
      query.where('warehouse_id', request.warehouseId)
    }

    if (request.query) {
      const q = `%${request.query}%`
      query
        .leftJoin('warehouses', 'warehouses.id', 'adjustments.warehouse_id')
        .where((inner) => {
          inner
            .whereILike('adjustments.name', q)
            .orWhereILike('adjustments.reason', q)
            .orWhereILike('warehouses.name', q)
        })
        .select('adjustments.*')
    }

    if (request.status && request.status.length > 0) {
      query.whereIn('status', request.status)
    }

    const adjustments = await query
      .preload('warehouse')
      .orderByRaw(
        `CASE status ${Object.values(AdjustmentStatus)
          .map((s, i) => `WHEN '${s}' THEN ${i}`)
          .join(' ')} END`
      )
      .orderBy('created_at', 'desc')
      .paginate(request.page, 20)
    logger.info('Adjustments fetched successfully', { count: adjustments.length })
    return adjustments
  }

  async getAdjustmentDetails(adjustment: string) {
    logger.info('Fetching adjustment details', { adjustmentId: adjustment })

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      adjustment
    )

    const adjustmentDetails = await Adjustment.query()
      .where((q) => {
        if (isUuid) {
          q.where('id', adjustment)
        } else {
          q.where('name', adjustment)
          const adjMatch = adjustment.match(/^ADJ-([0-9A-Fa-f]{8})$/i)
          if (adjMatch) {
            q.orWhereRaw('id::text ILIKE ?', [`${adjMatch[1]}%`])
          }
        }
      })
      .preload('supervisor')
      .preload('warehouse')
      .preload('creator')
      .preload('completer')
      .preload('attachments')
      .firstOrFail()

    await adjustmentDetails.load('items', (itemQuery) => {
      itemQuery.preload('product', (productQuery) => {
        productQuery.select('id', 'name', 'categoryId').preload('category')
      })
      itemQuery.preload('stocks', (stockQuery) => {
        stockQuery.where('warehouse_id', adjustmentDetails.warehouseId)
      })
    })

    logger.info('Adjustment details fetched successfully', { adjustmentId: adjustment })

    if (adjustmentDetails.attachments) {
      await Promise.all(
        adjustmentDetails.attachments.map(async (att) => {
          att.url = await this.filesService.getUrl(att)
        })
      )
    }

    // Manually ensure pivot columns are serialized with the names the frontend expects
    const serialized = adjustmentDetails.serialize()
    const itemsWithPivot = adjustmentDetails.items.map((item) => {
      const itemJson = item.serialize()
      return {
        ...itemJson,
        __pivot_supply: item.$extras.pivot_supply || item.$extras.supply || itemJson.__pivot_supply,
        __pivot_quantity:
          item.$extras.pivot_quantity || item.$extras.quantity || itemJson.__pivot_quantity,
      }
    })

    return {
      ...serialized,
      items: itemsWithPivot,
    }
  }

  async createAdjustment(
    userId: string,
    request: AdjustmentCreateRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('Creating adjustment for warehouse', { request })
    const { warehouseId, reason, items, details } = request

    // Merge duplicate items (same variationId and supply type) to handle them gracefully
    const mergedItemsMap = new Map<
      string,
      { variationId: number; amount: number; supply: SupplyType }
    >()
    for (const item of items) {
      const key = `${item.variationId}-${item.supply}`
      const existing = mergedItemsMap.get(key)
      if (existing) {
        existing.amount += item.amount
      } else {
        mergedItemsMap.set(key, { ...item })
      }
    }
    const processedItems = Array.from(mergedItemsMap.values())

    const trx = await db.transaction()

    try {
      const adjustment = await Adjustment.create(
        {
          name: `ADJ-${DateTime.now().toFormat('yyyyMMdd-HHmmss')}`,
          warehouseId: warehouseId,
          warehouseSupervisor: userId,
          reason: reason,
          details: details || '',
          createdBy: userId,
          status: AdjustmentStatus.PENDING,
        },
        { client: trx }
      )

      for (const item of processedItems) {
        // Attach each item individually to handle multiple supply types for the same variationId
        await adjustment.related('items').attach(
          {
            [item.variationId]: {
              quantity: item.amount,
              supply: item.supply,
            },
          },
          trx
        )
      }

      if (request.attachmentIds && request.attachmentIds.length > 0) {
        if (request.attachmentIds.length > 8) {
          throw new Error('Maximum of 8 attachments allowed')
        }
        for (const fileId of request.attachmentIds) {
          const file = await File.findOrFail(fileId)
          file.useTransaction(trx).merge({
            resourceId: adjustment.id,
            resourceType: FileResourceType.ADJUSTMENT,
          })
          await file.save()
        }
      }

      await trx.commit()
      logger.info('Adjustment created successfully', { adjustmentId: adjustment.id })

      if (actor) {
        await this.audit.log(actor, {
          event: 'adjustment.created',
          auditableType: 'Adjustment',
          auditableId: adjustment.id,
          newValues: adjustment.toJSON(),
          ctx,
        })
      }

      return adjustment
    } catch (error) {
      await trx.rollback()
      logger.error('Failed to create adjustment', { error })
      throw error
    }
  }

  async updateAdjustment(
    adjustmentId: string,
    request: AdjustmentUpdateInfoRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('Updating adjustment info', { adjustmentId, request })

    const adjustment = await Adjustment.findOrFail(adjustmentId)
    const oldValues = adjustment.toJSON()

    if (adjustment.status !== AdjustmentStatus.PENDING) {
      logger.warn('Cannot update adjustment that is not pending', {
        adjustmentId,
        status: adjustment.status,
      })
      throw new Error('Only pending adjustments can be updated')
    }

    try {
      const trx = await db.transaction()
      adjustment.useTransaction(trx).merge({
        warehouseSupervisor: request.warehouseSupervisorId || adjustment.warehouseSupervisor,
        reason: request.reason || adjustment.reason,
        details: request.details || adjustment.details,
      })

      await adjustment.save()

      if (request.attachmentIds !== undefined) {
        // Disassociate old attachments
        await File.query({ client: trx })
          .where('resourceId', adjustment.id)
          .where('resourceType', FileResourceType.ADJUSTMENT)
          .update({ resourceId: null })

        // Associate new ones
        if (request.attachmentIds.length > 0) {
          if (request.attachmentIds.length > 8) {
            throw new Error('Maximum of 8 attachments allowed')
          }
          for (const fileId of request.attachmentIds) {
            const file = await File.findOrFail(fileId)
            file.useTransaction(trx).merge({
              resourceId: adjustment.id,
              resourceType: FileResourceType.ADJUSTMENT,
            })
            await file.save()
          }
        }
      }

      await trx.commit()

      logger.info('Adjustment updated successfully', { adjustmentId })

      if (actor) {
        await this.audit.log(actor, {
          event: 'adjustment.updated',
          auditableType: 'Adjustment',
          auditableId: adjustment.id,
          oldValues,
          newValues: adjustment.toJSON(),
          ctx,
        })
      }

      return adjustment
    } catch (error) {
      logger.error('Failed to update adjustment', { adjustmentId, error })
      throw error
    }
  }

  async approveAdjustment(adjustmentId: string, userId: string, actor?: User, ctx?: HttpContext) {
    logger.info('Approving adjustment', { adjustmentId, userId })

    const adjustment = await Adjustment.findOrFail(adjustmentId)
    const oldValues = adjustment.toJSON()

    if (adjustment.status !== AdjustmentStatus.PENDING) {
      logger.warn('Cannot approve adjustment that is not pending', {
        adjustmentId,
        status: adjustment.status,
      })
      throw new Error('Only pending adjustments can be approved')
    }

    const trx = await db.transaction()

    try {
      const items = await adjustment.related('items').query().pivotColumns(['quantity', 'supply'])

      for (const item of items) {
        await this.stocks.updateStock(
          adjustment.warehouseId,
          item.id,
          Number(item.$extras.pivot_quantity || item.$extras.quantity || 0),
          item.$extras.pivot_supply || item.$extras.supply,
          StockMovementTransaction.ADJUSTMENT,
          StockMovementReference.StockAdjustment,
          adjustment.name || `ADJ-${adjustment.id.slice(0, 8).toUpperCase()}`,
          trx
        )
      }
    } catch (error) {
      await trx.rollback()
      logger.error('Failed to update stock for adjustment approval', { adjustmentId, error })
      throw error
    }

    try {
      adjustment.status = AdjustmentStatus.APPROVED
      adjustment.completedBy = userId
      await adjustment.save()
      await trx.commit()

      logger.info('Adjustment approved successfully', { adjustmentId })

      if (actor) {
        await this.audit.log(actor, {
          event: 'adjustment.approved',
          auditableType: 'Adjustment',
          auditableId: adjustment.id,
          oldValues,
          newValues: adjustment.toJSON(),
          ctx,
        })
      }

      return adjustment
    } catch (error) {
      await trx.rollback()
      logger.error('Failed to approve adjustment', { adjustmentId, error })
      throw error
    }
  }

  async rejectAdjustment(adjustmentId: string, userId: string, actor?: User, ctx?: HttpContext) {
    logger.info('Rejecting adjustment', { adjustmentId, userId })

    const adjustment = await Adjustment.findOrFail(adjustmentId)
    const oldValues = adjustment.toJSON()

    if (adjustment.status !== AdjustmentStatus.PENDING) {
      logger.warn('Cannot reject adjustment that is not pending', {
        adjustmentId,
        status: adjustment.status,
      })
      throw new Error('Only pending adjustments can be rejected')
    }

    adjustment.status = AdjustmentStatus.REJECTED
    adjustment.completedBy = userId
    await adjustment.save()

    logger.info('Adjustment rejected successfully', { adjustmentId })

    if (actor) {
      await this.audit.log(actor, {
        event: 'adjustment.rejected',
        auditableType: 'Adjustment',
        auditableId: adjustment.id,
        oldValues,
        newValues: adjustment.toJSON(),
        ctx,
      })
    }

    return adjustment
  }

  async deleteAdjustment(adjustmentId: string, actor?: User, ctx?: HttpContext) {
    logger.info('Deleting adjustment', { adjustmentId })

    const adjustment = await Adjustment.findOrFail(adjustmentId)
    const oldValues = adjustment.toJSON()

    if (adjustment.status !== AdjustmentStatus.PENDING) {
      logger.warn('Cannot delete adjustment that is not pending', {
        adjustmentId,
        status: adjustment.status,
      })
      throw new Error('Only pending adjustments can be deleted')
    }

    logger.info('Deleting adjustment', { adjustmentId, status: adjustment.status })
    await adjustment.delete()

    if (actor) {
      await this.audit.log(actor, {
        event: 'adjustment.deleted',
        auditableType: 'Adjustment',
        auditableId: adjustment.id,
        oldValues,
        ctx,
      })
    }

    return true
  }
}
