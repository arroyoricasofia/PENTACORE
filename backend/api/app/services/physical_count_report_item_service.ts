import { type UpdatePhysicalCountReportItemRequest } from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import PhysicalCountReportItem from '#models/physical_count_report_item'
import { InventoryReportTime } from '@pentacore/models'
import db from '@adonisjs/lucid/services/db'

export default class PhysicalCountReportItemService {
  async updatePhysicalCountReportItem(
    physicalCountReportId: string,
    variationId: number,
    request: UpdatePhysicalCountReportItemRequest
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
        openingItem.useTransaction(trx).merge({
          good: request.openingItems.good ?? openingItem.good,
          semiDamaged: request.openingItems.semiDamaged ?? openingItem.semiDamaged,
          damaged: request.openingItems.damaged ?? openingItem.damaged,
        })
      }
      if (request.closingItems) {
        const item = await PhysicalCountReportItem.query()
          .where('reportId', physicalCountReportId)
          .where('variationId', variationId)
          .where('time', InventoryReportTime.CLOSING)
          .firstOrFail()

        item.useTransaction(trx).merge({
          good: request.closingItems.good ?? item.good,
          semiDamaged: request.closingItems.semiDamaged ?? item.semiDamaged,
          damaged: request.closingItems.damaged ?? item.damaged,
        })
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
