import {
  CreatePhysicalCountReportRequest,
  PhysicalCountReportIndexRequest,
} from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import { inject } from '@adonisjs/core'
import PhysicalCountReport from '#models/physical_count_report'
import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import { InventoryReportTime, PhysicalCountVarianceStatus } from '@pentacore/models'
import PhysicalCountVariance from '#models/physical_count_variance'
import emitter from '@adonisjs/core/services/emitter'
import AuditService from '#services/audit_service'
import type User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export default class PhysicalCountReportsService {
  constructor(protected audit: AuditService) {}

  async physicalCountReportsIndex(warehouseId: string, page: number = 1) {
    logger.info(`Fetching existing physical count reports for warehouse ID: ${warehouseId}`)
    const reports = await PhysicalCountReport.query()
      .orderBy('createdAt', 'desc')
      .paginate(page, 30)
      .then((result) => {
        return result.map((report) => ({
          id: report.id,
          date: report.createdAt.toString(),
        }))
      })

    logger.info(`Found ${reports.length} physical count reports for warehouse ID: ${warehouseId}`)
    return reports
  }

  async createPhysicalCountReport(
    userId: string,
    request: CreatePhysicalCountReportRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info(
      `Creating physical count report for warehouse ID: ${request.warehouseId} by user ID: ${request.countedBy}`
    )

    if (request.items.length === 0) {
      logger.warn('Attempted to create physical count report with no items', {
        warehouseId: request.warehouseId,
        countedBy: request.countedBy,
      })
      throw new Error('At least one item must be included in the physical count report')
    }

    if (request.time === InventoryReportTime.CLOSING) {
      const openingReport = await PhysicalCountReport.query()
        .where('warehouseId', request.warehouseId)
        .where('date', new Date())
        .first()

      if (!openingReport) {
        logger.warn('Attempted to create closing physical count report without an opening report', {
          warehouseId: request.warehouseId,
          date: DateTime.now(),
        })
        throw new Error(
          'An opening physical count report must be completed before creating a closing report'
        )
      }
    }

    const trx = await db.transaction()

    const report = await PhysicalCountReport.firstOrCreate(
      {
        createdBy: userId,
        warehouseId: request.warehouseId,
        date: DateTime.now(),
        countedBy: request.countedBy,
        note: request.note,
        openingTime: DateTime.now().set({ hour: 7, minute: 0, second: 0, millisecond: 0 }),
        closingTime: DateTime.now().set({ hour: 17, minute: 0, second: 0, millisecond: 0 }),
      },
      {},
      { client: trx }
    )

    if (!report) {
      await trx.rollback()
      throw new Error('Failed to create physical count report')
    }

    try {
      const reportItems = request.items.map((item) => ({
        reportId: report.id,
        variationId: item.variationId,
        time: request.time,
        good: item.good || 0,
        semiDamaged: item.semiDamaged || 0,
        damaged: item.damaged || 0,
      }))

      await report.related('items').createMany(reportItems, { client: trx })

      await trx.commit()
      logger.info(`Physical count report created successfully with ID: ${report.id}`)
      logger.info(`Emitting physical count report completed event for report ID: ${report.id}`)
      if (request.time === InventoryReportTime.OPENING) {
        await emitter.emit('inventory:opening_physical_count_report_created', report)
      } else {
        await emitter.emit('inventory:closing_physical_count_report_created', report)
      }

      if (actor) {
        await this.audit.log(actor, {
          event: 'inventory.physical_count_created',
          auditableType: 'PhysicalCountReport',
          auditableId: report.id,
          newValues: report.toJSON(),
          ctx,
        })
      }

      return report
    } catch (error) {
      await trx.rollback()
      logger.error('Failed to create physical count report items', { error })
      throw new Error('Failed to create physical count report items')
    }
  }

  async getPhysicalCountReport(warehouseId: string, request: PhysicalCountReportIndexRequest) {
    logger.info(`Fetching physical count report for warehouse ${warehouseId}`)

    const report = await PhysicalCountReport.query()
      .where('warehouseId', warehouseId)
      .where('date', request.date || new Date())
      .select(['id', 'warehouse_id', 'date', 'opening_time', 'closing_time', 'note', 'counted_by'])
      .firstOrFail()

    const varianceQuery = PhysicalCountVariance.query()
      .where('reportId', report.id)
      .preload('variation', (q) => {
        q.select(['id', 'sku']).preload('product', (p) => p.select(['id', 'name']))
      })

    if (request.status?.length) {
      if (
        request.status.includes(PhysicalCountVarianceStatus.DIFFERENT) &&
        !request.status.includes(PhysicalCountVarianceStatus.GOOD)
      ) {
        varianceQuery.where('has_variance', true)
      } else if (
        request.status.includes(PhysicalCountVarianceStatus.GOOD) &&
        !request.status.includes(PhysicalCountVarianceStatus.DIFFERENT)
      ) {
        varianceQuery.where('has_variance', false)
      }
    }

    varianceQuery.orderByRaw('has_variance DESC').orderBy('variation_id', 'asc')

    const variances = await varianceQuery.paginate(request.page, 30)

    // Format response
    const data = variances.all().map((variance) => ({
      variation: {
        id: variance.variation.id,
        sku: variance.variation.sku,
        product: {
          id: variance.variation.product?.id,
          name: variance.variation.product?.name,
        },
      },
      opening: {
        snapshot: {
          good: variance.openingSnapshotGood,
          semiDamaged: variance.openingSnapshotSemiDamaged,
          damaged: variance.openingSnapshotDamaged,
        },
        counted: {
          good: variance.openingCountedGood,
          semiDamaged: variance.openingCountedSemiDamaged,
          damaged: variance.openingCountedDamaged,
        },
        variance: {
          good: variance.openingVarianceGood,
          semiDamaged: variance.openingVarianceSemiDamaged,
          damaged: variance.openingVarianceDamaged,
          hasVariance: variance.hasOpeningVariance,
        },
      },
      closing: {
        snapshot: {
          good: variance.closingSnapshotGood,
          semiDamaged: variance.closingSnapshotSemiDamaged,
          damaged: variance.closingSnapshotDamaged,
        },
        counted: {
          good: variance.closingCountedGood,
          semiDamaged: variance.closingCountedSemiDamaged,
          damaged: variance.closingCountedDamaged,
        },
        variance: {
          good: variance.closingVarianceGood,
          semiDamaged: variance.closingVarianceSemiDamaged,
          damaged: variance.closingVarianceDamaged,
          hasVariance: variance.hasClosingVariance,
        },
        isComplete: variance.isClosingComplete,
      },
      hasVariance: variance.hasVariance,
    }))

    return {
      report: {
        id: report.id,
        warehouseId: report.warehouseId,
        date: report.date,
        openingTime: report.openingTime,
        closingTime: report.closingTime,
        note: report.note,
        countedBy: report.countedBy,
        status: report.status,
      },
      variances: {
        meta: variances.getMeta(),
        data,
      },
    }
  }
}
