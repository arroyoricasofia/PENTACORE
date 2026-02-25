import db from '@adonisjs/lucid/services/db'
import InventorySnapshot from '#models/inventory_snapshot'
import PhysicalCountReport from '#models/physical_count_report'
import PhysicalCountReportItem from '#models/physical_count_report_item'
import { DateTime } from 'luxon'
import logger from '@adonisjs/core/services/logger'
import { InventoryReportTime, PhysicalCountReportStatus } from '@pentacore/models'
import PhysicalCountVariance from '#models/physical_count_variance'

export class PhysicalCountReportVarianceService {
  static async compute(report: PhysicalCountReport, time: InventoryReportTime) {
    logger.info(`Computing ${time} variance for report ${report.id}`)
    const client = await db.transaction()

    if (time === InventoryReportTime.CLOSING) {
      const openingExists = await PhysicalCountVariance.query({ client })
        .where('report_id', report.id)
        .first()

      if (!openingExists) {
        logger.warn(`Opening variance not found for report ${report.id}, computing opening first`)

        throw new Error(
          `Cannot compute closing variance without opening variance for report ${report.id}`
        )
      }
    }

    try {
      const snapshotDate =
        time === InventoryReportTime.OPENING ? report.openingTime : report.closingTime

      if (!snapshotDate) {
        logger.warn(`No ${time} time set on report ${report.id}`)
        return false
      }

      const [snapshot, items] = await Promise.all([
        InventorySnapshot.query()
          .where('warehouseId', report.warehouseId)
          .where('time', time)
          .where('snapshotDate', snapshotDate.toSQL()!)
          .preload('items')
          .first(),

        PhysicalCountReportItem.query().where('reportId', report.id).where('time', time),
      ])

      if (!snapshot) {
        await report.merge({ status: PhysicalCountReportStatus.VARIANCE_PENDING }).save()

        logger.warn(`Snapshot not ready for report ${report.id} (${time}), deferring`)
        return false
      }

      const snapshotMap = new Map(snapshot.items.map((i) => [i.variationId, i]))
      const countMap = new Map(items.map((i) => [i.variationId, i]))

      const variationIds = [...new Set(snapshot.items.map((i) => i.variationId))]
      const now = DateTime.now().toSQL()!

      const varianceRows = variationIds.map((variationId) => {
        const snap = snapshotMap.get(variationId)
        const count = countMap.get(variationId)

        const varianceGood = (count?.good ?? 0) - (snap?.good ?? 0)
        const varianceSemiDamaged = (count?.semiDamaged ?? 0) - (snap?.semiDamaged ?? 0)
        const varianceDamaged = (count?.damaged ?? 0) - (snap?.damaged ?? 0)

        const isOpening = time === InventoryReportTime.OPENING

        return {
          report_id: report.id,
          variation_id: variationId,

          ...(isOpening
            ? {
                opening_snapshot_good: snap?.good ?? 0,
                opening_snapshot_semi_damaged: snap?.semiDamaged ?? 0,
                opening_snapshot_damaged: snap?.damaged ?? 0,
                opening_counted_good: count?.good ?? 0,
                opening_counted_semi_damaged: count?.semiDamaged ?? 0,
                opening_counted_damaged: count?.damaged ?? 0,
                opening_variance_good: varianceGood,
                opening_variance_semi_damaged: varianceSemiDamaged,
                opening_variance_damaged: varianceDamaged,
                has_opening_variance:
                  varianceGood !== 0 || varianceSemiDamaged !== 0 || varianceDamaged !== 0,
              }
            : {
                closing_snapshot_good: snap?.good ?? 0,
                closing_snapshot_semi_damaged: snap?.semiDamaged ?? 0,
                closing_snapshot_damaged: snap?.damaged ?? 0,
                closing_counted_good: count?.good ?? 0,
                closing_counted_semi_damaged: count?.semiDamaged ?? 0,
                closing_counted_damaged: count?.damaged ?? 0,
                closing_variance_good: varianceGood,
                closing_variance_semi_damaged: varianceSemiDamaged,
                closing_variance_damaged: varianceDamaged,
                has_closing_variance:
                  varianceGood !== 0 || varianceSemiDamaged !== 0 || varianceDamaged !== 0,
                is_closing_complete: !!count,
              }),

          has_variance: varianceGood !== 0 || varianceSemiDamaged !== 0 || varianceDamaged !== 0,
          created_at: now,
          updated_at: now,
        }
      })

      if (time === InventoryReportTime.OPENING) {
        await client.table('physical_count_variances').multiInsert(varianceRows)
      } else {
        for (const row of varianceRows) {
          await PhysicalCountVariance.query({ client })
            .where('report_id', row.report_id)
            .where('variation_id', row.variation_id)
            .update(row)
        }
      }

      await report
        .useTransaction(client)
        .merge({
          status:
            time === InventoryReportTime.CLOSING
              ? PhysicalCountReportStatus.VARIANCE_COMPLETE
              : PhysicalCountReportStatus.OPENING_COMPLETE,
        })
        .save()

      await client.commit()

      logger.info(`${time} variance computed for report ${report.id}, ${varianceRows.length} rows`)
      return true
    } catch (error) {
      await client.rollback()
      throw error
    }
  }

  async computeItemVariance(reportItem: PhysicalCountReportItem, time: InventoryReportTime) {
    const report = await PhysicalCountReport.query().where('id', reportItem.reportId).first()

    if (!report) {
      throw new Error(`Report not found for ID ${reportItem.reportId}`)
    }

    const snapshot = await InventorySnapshot.query()
      .where('warehouseId', report.warehouseId)
      .where('time', time)
      .where(
        'snapshotDate',
        time === InventoryReportTime.OPENING
          ? report.openingTime.toJSDate()
          : report.closingTime!.toJSDate()
      )
      .preload('items')
      .first()

    if (!snapshot) {
      throw new Error(
        `Snapshot not found for warehouse ${report.warehouseId} and time ${time}. Cannot compute variance without snapshot.`
      )
    }

    const snapItem = snapshot.items.find((i) => i.variationId === reportItem.variationId)

    if (!snapItem) {
      throw new Error(
        `Snapshot item not found for variation ${reportItem.variationId} in snapshot ${snapshot.id}`
      )
    }

    const existingVariance = await PhysicalCountVariance.query()
      .where('report_id', reportItem.reportId)
      .where('variation_id', reportItem.variationId)
      .first()

    const varianceGood = reportItem.good - snapItem.good
    const varianceSemiDamaged = reportItem.semiDamaged - snapItem.semiDamaged
    const varianceDamaged = reportItem.damaged - snapItem.damaged
    const hasVariance = varianceGood !== 0 || varianceSemiDamaged !== 0 || varianceDamaged !== 0

    const varianceData = {
      reportId: reportItem.reportId,
      variationId: reportItem.variationId,
      hasVariance,
      ...(time === InventoryReportTime.OPENING
        ? {
            openingSnapshotGood: snapItem.good,
            openingSnapshotSemiDamaged: snapItem.semiDamaged,
            openingSnapshotDamaged: snapItem.damaged,
            openingCountedGood: reportItem.good,
            openingCountedSemiDamaged: reportItem.semiDamaged,
            openingCountedDamaged: reportItem.damaged,
            openingVarianceGood: varianceGood,
            openingVarianceSemiDamaged: varianceSemiDamaged,
            openingVarianceDamaged: varianceDamaged,
            hasOpeningVariance: hasVariance,
          }
        : {
            closingSnapshotGood: snapItem.good,
            closingSnapshotSemiDamaged: snapItem.semiDamaged,
            closingSnapshotDamaged: snapItem.damaged,
            closingCountedGood: reportItem.good,
            closingCountedSemiDamaged: reportItem.semiDamaged,
            closingCountedDamaged: reportItem.damaged,
            closingVarianceGood: varianceGood,
            closingVarianceSemiDamaged: varianceSemiDamaged,
            closingVarianceDamaged: varianceDamaged,
            hasClosingVariance: hasVariance,
            isClosingComplete: true,
          }),
    }

    if (existingVariance) {
      await existingVariance.merge(varianceData).save()
      logger.info(
        `Updated variance for report ${reportItem.reportId}, variation ${reportItem.variationId} (${time})`
      )
    } else {
      // Create new variance
      await PhysicalCountVariance.create(varianceData)
      logger.info(
        `Created variance for report ${reportItem.reportId}, variation ${reportItem.variationId} (${time})`
      )
    }
  }
}
