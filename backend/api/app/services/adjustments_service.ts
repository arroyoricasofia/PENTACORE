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
  StockMovementReference,
  StockMovementTransaction,
  WarehouseScope,
} from '@pentacore/models'
import User from '#models/user'

@inject()
export default class AdjustmentsService {
  constructor(protected stocks: StocksService) {}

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

    const adjustmentDetails = await Adjustment.query()
      .where('id', adjustment)
      .preload('supervisor')
      .preload('warehouse')
      .preload('creator')
      .preload('completer')
      .firstOrFail()

    await adjustmentDetails.load('items', (itemQuery) => {
      itemQuery.preload('product', (productQuery) => {
        productQuery.select('id', 'name')
      })
      itemQuery.preload('stocks', (stockQuery) => {
        stockQuery.where('warehouse_id', adjustmentDetails.warehouseId)
      })
    })

    logger.info('Adjustment details fetched successfully', { adjustmentId: adjustment })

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

  async createAdjustment(userId: string, request: AdjustmentCreateRequest) {
    logger.info('Creating adjustment for warehouse', { request })
    const { warehouseId, reason, items } = request

    // Check for duplicate items (same variationId and supply type)
    const itemSet = new Set<string>()
    for (const item of items) {
      const key = `${item.variationId}-${item.supply}`
      if (itemSet.has(key)) {
        throw new Error(
          `Duplicate item found: Variation ${item.variationId} with supply type ${item.supply}`
        )
      }
      itemSet.add(key)
    }

    const trx = await db.transaction()

    try {
      const adjustment = await Adjustment.create(
        {
          name: `ADJ-${DateTime.now().toFormat('yyyyMMdd-HHmmss')}`,
          warehouseId: warehouseId,
          warehouseSupervisor: userId,
          reason: reason || '',
          createdBy: userId,
          status: AdjustmentStatus.PENDING,
        },
        { client: trx }
      )

      // Validate unique variationId-supply combinations
      const seenItems = new Set<string>()
      for (const item of request.items) {
        const key = `${item.variationId}-${item.supply}`
        if (seenItems.has(key)) {
          logger.warn('Duplicate item detected in adjustment request', { item })
          throw new Error(
            `Duplicate entry for variation ${item.variationId} with supply ${item.supply}`
          )
        }
        seenItems.add(key)

        // Attach each item individually to avoid overwriting same variationId with different supply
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

      await trx.commit()
      logger.info('Adjustment created successfully', { adjustmentId: adjustment.id })
      return adjustment
    } catch (error) {
      await trx.rollback()
      logger.error('Failed to create adjustment', { error })
      throw error
    }
  }

  async updateAdjustment(adjustmentId: string, request: AdjustmentUpdateInfoRequest) {
    logger.info('Updating adjustment info', { adjustmentId, request })

    const adjustment = await Adjustment.findOrFail(adjustmentId)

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
      })

      await adjustment.save()
      await trx.commit()

      logger.info('Adjustment updated successfully', { adjustmentId })
      return adjustment
    } catch (error) {
      logger.error('Failed to update adjustment', { adjustmentId, error })
      throw error
    }
  }

  async approveAdjustment(adjustmentId: string, userId: string) {
    logger.info('Approving adjustment', { adjustmentId, userId })

    const adjustment = await Adjustment.findOrFail(adjustmentId)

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

      await Promise.all(
        items.map((item) =>
          this.stocks.updateStock(
            adjustment.warehouseId,
            item.id,
            Number(item.$extras.pivot_quantity || item.$extras.quantity || 0),
            item.$extras.pivot_supply || item.$extras.supply,
            StockMovementTransaction.ADJUSTMENT,
            StockMovementReference.StockAdjustment,
            adjustment.id,
            trx
          )
        )
      )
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
      return adjustment
    } catch (error) {
      await trx.rollback()
      logger.error('Failed to approve adjustment', { adjustmentId, error })
      throw error
    }
  }

  async rejectAdjustment(adjustmentId: string, userId: string) {
    logger.info('Rejecting adjustment', { adjustmentId, userId })

    const adjustment = await Adjustment.findOrFail(adjustmentId)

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
    return adjustment
  }

  async deleteAdjustment(adjustmentId: string) {
    logger.info('Deleting adjustment', { adjustmentId })

    const adjustment = await Adjustment.findOrFail(adjustmentId)

    if (adjustment.status !== AdjustmentStatus.PENDING) {
      logger.warn('Cannot delete adjustment that is not pending', {
        adjustmentId,
        status: adjustment.status,
      })
      throw new Error('Only pending adjustments can be deleted')
    }

    logger.info('Deleting adjustment', { adjustmentId, status: adjustment.status })
    await adjustment.delete()
    return true
  }
}
