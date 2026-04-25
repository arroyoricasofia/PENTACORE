import { type UpdatePhysicalCountReportItemRequest } from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import PhysicalCountReportItem from '#models/physical_count_report_item'
import { InventoryReportTime } from '@pentacore/models'
import db from '@adonisjs/lucid/services/db'
import AuditService from '#services/audit_service'
import { inject } from '@adonisjs/core'
import type User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export default class PhysicalCountReportItemService {
  constructor(protected audit: AuditService) {}
  async updatePhysicalCountReportItem(
    physicalCountReportId: string,
    variationId: number,
    request: UpdatePhysicalCountReportItemRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info(
      `Updating physical count report with ID: ${physicalCountReportId} for report item ID: ${variationId}`
    )

    const openingItem = await PhysicalCountReportItem.query()
      .where('reportId', physicalCountReportId)
      .where('variationId', variationId)
      .where('time', InventoryReportTime.OPENING)
      .firstOrFail()

    const trx = await db.transaction()
    try {
      if (request.openingItems) {
        const oldValues = openingItem.toJSON()
        openingItem.useTransaction(trx).merge({
          good: request.openingItems.good ?? openingItem.good,
          semiDamaged: request.openingItems.semiDamaged ?? openingItem.semiDamaged,
          damaged: request.openingItems.damaged ?? openingItem.damaged,
        })
        await openingItem.save()

        if (actor) {
          await this.audit.log(actor, {
            event: 'inventory.physical_count_item_updated',
            auditableType: 'PhysicalCountReportItem',
            auditableId: openingItem.id.toString(),
            oldValues,
            newValues: openingItem.toJSON(),
            ctx,
          })
        }
      }

      if (request.closingItems) {
        const item = await PhysicalCountReportItem.query()
          .where('reportId', physicalCountReportId)
          .where('variationId', variationId)
          .where('time', InventoryReportTime.CLOSING)
          .firstOrFail()

        const oldValues = item.toJSON()
        item.useTransaction(trx).merge({
          good: request.closingItems.good ?? item.good,
          semiDamaged: request.closingItems.semiDamaged ?? item.semiDamaged,
          damaged: request.closingItems.damaged ?? item.damaged,
        })
        await item.save()

        if (actor) {
          await this.audit.log(actor, {
            event: 'inventory.physical_count_item_updated',
            auditableType: 'PhysicalCountReportItem',
            auditableId: item.id.toString(),
            oldValues,
            newValues: item.toJSON(),
            ctx,
          })
        }
      }

      logger.info(
        `Successfully updated physical count report item for report ID: ${physicalCountReportId} and variation ID: ${variationId}`
      )
      await trx.commit()
      return true
    } catch (error) {
      logger.error(
        `Error updating physical count report item for report ID: ${physicalCountReportId} and variation ID: ${variationId} - ${error instanceof Error ? error.message : String(error)}`
      )
      await trx.rollback()
      return false
    }
  }
}
