import {
  type AdjustmentUpdateItemRequest,
  type InventoryOrderItemRequest,
} from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import Adjustment from '#models/adjustment'
import { AdjustmentStatus } from '@pentacore/models'
import AuditService from '#services/audit_service'
import type User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'

@inject()
export default class AdjustmentItemsService {
  constructor(protected audit: AuditService) {}

  async createAdjustmentItem(
    adjustmentId: string,
    request: InventoryOrderItemRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('Creating adjustment item for warehouse', { adjustmentId, request })
    const adjustment = await Adjustment.findOrFail(adjustmentId)
    await this.confirmAdjustmentStatus(adjustment)

    const existingItem = await adjustment
      .related('items')
      .query()
      .where('variation_id', request.variationId)
      .wherePivot('supply', request.supply)
      .first()

    if (existingItem) {
      logger.warn(
        'Attempted to add an item to the adjustment that already exists with the same variation and supply',
        { adjustmentId, variationId: request.variationId, supply: request.supply }
      )
      throw new Error(
        'An item with the same variation and supply already exists in this adjustment'
      )
    }

    try {
      logger.info('Creating adjustment item', { adjustmentId, request })

      await adjustment.related('items').attach({
        [request.variationId]: {
          quantity: request.amount,
          supply: request.supply,
        },
      })

      if (actor) {
        await this.audit.log(actor, {
          event: 'adjustment.item_created',
          auditableType: 'Adjustment',
          auditableId: adjustment.id,
          newValues: adjustment.toJSON(),
          ctx,
        })
      }

      return true
    } catch (error) {
      logger.error('Failed to create adjustment item', { adjustmentId, error })
      throw error
    }
  }

  async updateAdjustmentItem(
    adjustmentId: string,
    itemId: number,
    request: AdjustmentUpdateItemRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('Updating adjustment item', { itemId, request })
    const adjustment = await Adjustment.findOrFail(adjustmentId)
    const oldValues = adjustment.toJSON()
    const item = await this.getAdjustmentItem(adjustment, itemId)

    if (request.variationId || request.supply) {
      const conflict = await adjustment
        .related('items')
        .query()
        .where('variation_id', request.variationId ?? item.id)
        .wherePivot('supply', request.supply ?? item.$extras.pivot_supply)
        .wherePivot('id', '!=', itemId)
        .first()

      if (conflict) {
        logger.warn(
          'Attempted to update adjustment item to a variation that already exists in the adjustment',
          {
            adjustmentId,
            itemId,
            newVariationId: request.variationId,
          }
        )

        throw new Error(
          'An item with the same variation and supply already exists in this adjustment'
        )
      }
    }

    try {
      logger.info('Updating adjustment item', { adjustmentId, itemId, request })

      if (request.variationId) {
        await adjustment.related('items').detach([itemId])
        await adjustment.related('items').attach({
          [request.variationId]: {
            quantity: request.amount ?? item.$extras.pivot_quantity,
            supply: request.supply ?? item.$extras.pivot_supply,
          },
        })
      } else {
        await adjustment.related('items').sync(
          {
            [item.id]: {
              quantity: request.amount ?? item.$extras.pivot_quantity,
              supply: request.supply ?? item.$extras.pivot_supply,
            },
          },
          false
        )
      }

      await item.save()

      if (actor) {
        await this.audit.log(actor, {
          event: 'adjustment.item_updated',
          auditableType: 'Adjustment',
          auditableId: adjustment.id,
          oldValues,
          newValues: adjustment.toJSON(),
          ctx,
        })
      }

      return true
    } catch (error) {
      logger.error('Failed to update adjustment item', { adjustmentId, itemId, error })
      throw error
    }
  }

  async deleteAdjustmentItem(
    adjustmentId: string,
    itemId: number,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('Deleting adjustment item', { adjustmentId, itemId })
    const adjustment = await Adjustment.findOrFail(adjustmentId)
    const oldValues = adjustment.toJSON()
    const item = await this.getAdjustmentItem(adjustment, itemId)

    try {
      logger.info('Deleting adjustment item', { adjustmentId, itemId })
      await adjustment.related('items').detach([item.id])

      if (actor) {
        await this.audit.log(actor, {
          event: 'adjustment.item_deleted',
          auditableType: 'Adjustment',
          auditableId: adjustment.id,
          oldValues,
          ctx,
        })
      }

      return true
    } catch (error) {
      logger.error('Failed to delete adjustment item', { adjustmentId, itemId, error })
      throw error
    }
  }

  private async getAdjustmentItem(adjustment: Adjustment, itemId: number) {
    await this.confirmAdjustmentStatus(adjustment)

    const item = await adjustment.related('items').query().wherePivot('id', itemId).first()

    if (!item) {
      logger.warn('Adjustment item not found', { adjustmentId: adjustment.id, itemId })
      throw new Error('Adjustment item not found')
    }

    return item
  }

  private async confirmAdjustmentStatus(adjustment: Adjustment) {
    if (adjustment.status !== AdjustmentStatus.PENDING) {
      logger.warn('Attempted to modify an adjustment that is not pending', {
        adjustmentId: adjustment.id,
        status: adjustment.status,
      })
      throw new Error('Only pending adjustments can be modified')
    }
  }
}
