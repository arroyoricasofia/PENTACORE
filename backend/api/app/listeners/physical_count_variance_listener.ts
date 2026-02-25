import { PhysicalCountReportVarianceService } from '#services/physical_count_report_variance_service'
import { InventoryReportTime } from '@pentacore/models/enums/inventory_report_time.js'
import InventorySnapshot from '#models/inventory_snapshot'
import PhysicalCountReport from '#models/physical_count_report'
import { PhysicalCountReportStatus } from '@pentacore/models'

export default class PhysicalCountVarianceListener {
  async onOpeningReport(report: PhysicalCountReport) {
    const snapshot = await InventorySnapshot.query()
      .where('warehouseId', report.warehouseId)
      .where('time', InventoryReportTime.OPENING)
      .where('snapshotDate', report.openingTime.toSQL()!)
      .first()

    if (!snapshot) {
      await report.merge({ status: PhysicalCountReportStatus.OPENING_PENDING }).save()
      return
    }

    await PhysicalCountReportVarianceService.compute(report, InventoryReportTime.OPENING)
  }

  async onOpeningSnapshot(snapshot: InventorySnapshot) {
    const report = await PhysicalCountReport.query()
      .where('warehouseId', snapshot.warehouseId)
      .where('openingTime', snapshot.snapshotDate.toJSDate())
      .first()

    if (!report) {
      return
    }

    await PhysicalCountReportVarianceService.compute(report, InventoryReportTime.OPENING)
  }

  async onClosingReport(report: PhysicalCountReport) {
    const snapshot = await InventorySnapshot.query()
      .where('warehouseId', report.warehouseId)
      .where('time', InventoryReportTime.CLOSING)
      .where('snapshotDate', report.closingTime.toSQL()!)
      .first()

    if (!snapshot) {
      await report.merge({ status: PhysicalCountReportStatus.VARIANCE_PENDING }).save()
      return
    }
    await PhysicalCountReportVarianceService.compute(report, InventoryReportTime.CLOSING)
  }

  async onClosingSnapshot(snapshot: InventorySnapshot) {
    const report = await PhysicalCountReport.query()
      .where('warehouseId', snapshot.warehouseId)
      .where('closingTime', snapshot.snapshotDate.toJSDate())
      .first()

    if (!report) {
      return
    }

    await PhysicalCountReportVarianceService.compute(report, InventoryReportTime.CLOSING)
  }
}
