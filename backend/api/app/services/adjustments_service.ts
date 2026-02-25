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
import { AdjustmentStatus } from '@pentacore/models/enums/adjustment_status.js'
import { StockMovementTransaction } from '@pentacore/models/enums/stock_movement_transaction.js'
import { StockMovementReference } from '@pentacore/models/enums/stock_movement_reference.js'

@inject()
export default class AdjustmentsService {
  constructor(protected stocks: StocksService) {}

  async adjustmentsIndex(request: AdjustmentIndexRequest) {
    logger.info('Fetching adjustments with filters', { filters: request })
    const query = Adjustment.query()

    if (request.warehouseId) {
      query.where('warehouse_id', request.warehouseId)
    }

    if (request.status && request.status.length > 0) {
      query.whereIn('status', request.status)
    }

    const STATUS_ORDER = ['pending', 'approved', 'rejected', 'cancelled']

    const adjustments = await query
      .preload('warehouse')
      .orderByRaw(
        `CASE status ${STATUS_ORDER.map((s, i) => `WHEN '${s}' THEN ${i}`).join(' ')} END`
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
      .preload('items', (query) => {
        query.preload('product').select('id', 'name')
      })
      .firstOrFail()

    logger.info('Adjustment details fetched successfully', { adjustmentId: adjustment })
    return adjustmentDetails
  }

  async createAdjustment(warehouseId: string, userId: string, request: AdjustmentCreateRequest) {
    logger.info('Creating adjustment for warehouse', { warehouseId, request })
    const trx = await db.transaction()

    try {
      const adjustment = await Adjustment.create(
        {
          warehouseId,
          warehouseSupervisor: request.warehouseSupervisorId,
          reason: request.reason || '',
          createdBy: userId,
        },
        { client: trx }
      )

      const pivotData = Object.fromEntries(
        request.items.map((item) => [
          item.variationId,
          { quantity: item.amount, supply: item.supply },
        ])
      )

      await adjustment.related('items').attach(pivotData, trx)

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
      const items = await adjustment.related('items').query()

      await Promise.all(
        items.map((item) =>
          this.stocks.updateStock(
            adjustment.warehouseId,
            item.id,
            item.$extras.quantity,
            item.$extras.supply,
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
