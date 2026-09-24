import { inject } from '@adonisjs/core'
import { FilesService } from '#services/files_service'
import StocksService from '#services/stocks_service'
import AuditService from '#services/audit_service'
import FulfillmentService from '#services/fulfillment_service'
import DiscrepancyReport from '#models/discrepancy_report'
import DiscrepancyReportItem from '#models/discrepancy_report_item'
import File from '#models/file'
import User from '#models/user'
import WarehouseStock from '#models/warehouse_stock'
import InsufficientStockException from '#exceptions/insufficient_stock_exception'
import db from '@adonisjs/lucid/services/db'
import type { HttpContext } from '@adonisjs/core/http'
import { TransactionClientContract } from '@adonisjs/lucid/types/database'
import {
  DiscrepancyReportStatus,
  FileResourceType,
  StockMovementReference,
  StockMovementTransaction,
  SupplyType,
  WarehouseScope,
} from '@pentacore/models'
import {
  CreateDiscrepancyReportRequest,
  DiscrepancyReportIndexParams,
  UpdateDiscrepancyReportRequest,
} from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'

@inject()
export class DiscrepancyReportsService {
  constructor(
    protected filesService: FilesService,
    protected stocks: StocksService,
    protected audit: AuditService,
    protected fulfillment: FulfillmentService
  ) {}

  async discrepancyReportsIndex(params: DiscrepancyReportIndexParams, user: User) {
    logger.info('Fetching discrepancy reports', { params, userId: user.id })
    const query = DiscrepancyReport.query()

    const isRestricted = user.warehouseScope === WarehouseScope.SPECIFIC
    const allowedIds = (((user as any).warehouses as { id: string }[]) ?? []).map((w) => w.id)

    if (isRestricted) {
      if (params.warehouseId) {
        if (!allowedIds.includes(params.warehouseId)) {
          throw new Error('Access denied to requested warehouse')
        }
        query.where('warehouse_id', params.warehouseId)
      } else {
        query.whereIn('warehouse_id', allowedIds)
      }
    } else if (params.warehouseId) {
      query.where('warehouse_id', params.warehouseId)
    }

    if (params.query) {
      const q = `%${params.query}%`
      query
        .leftJoin('warehouses', 'warehouses.id', 'discrepancy_reports.warehouse_id')
        .where((inner) => {
          inner
            .whereILike('discrepancy_reports.reason', q)
            .orWhereILike('discrepancy_reports.description', q)
            .orWhereILike('warehouses.name', q)
        })
        .select('discrepancy_reports.*')
    }

    if (params.status && params.status.length > 0) {
      query.whereIn('status', params.status)
    }

    query
      .orderByRaw(
        `
        CASE status
          WHEN 'pending' THEN 1
          WHEN 'pending_receipt' THEN 2
          WHEN 'approved' THEN 3
          WHEN 'rejected' THEN 4
          ELSE 5
        END ASC
      `
      )
      .orderBy('created_at', 'desc')

    const reports = await query
      .preload('warehouse')
      .preload('creator')
      .preload('completer')
      .paginate(params.page ?? 1, params.pageSize ?? 10)

    logger.info('Discrepancy reports fetched', { count: reports.length })
    return reports
  }

  async getDiscrepancyReport(id: string) {
    logger.info('Fetching discrepancy report details', { id })

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)

    const report = await DiscrepancyReport.query()
      .where((q) => {
        if (isUuid) {
          q.where('id', id)
        } else {
          const drMatch = id.match(/^DR-([0-9A-Fa-f]{8})$/i)
          if (drMatch) {
            q.whereRaw('id::text ILIKE ?', [`${drMatch[1]}%`])
          } else if (id.startsWith('DR-')) {
            const orderName = id.replace(/^DR-/, '')
            q.whereIn('inventory_order_id', (sub) => {
              sub.from('inventory_orders').select('id').where('name', orderName)
            })
          } else {
            q.where('id', id)
          }
        }
      })
      .preload('warehouse')
      .preload('creator')
      .preload('supervisor')
      .preload('completer')
      .preload('items', (itemQuery) => {
        itemQuery.preload('variation', (variationQuery) => {
          variationQuery.preload('product')
        })
      })
      .preload('attachments')
      .firstOrFail()

    if (report.attachments) {
      await Promise.all(
        report.attachments.map(async (att) => {
          att.url = await this.filesService.getUrl(att)
        })
      )
    }

    return report
  }

  async createDiscrepancyReport(
    userId: string,
    request: CreateDiscrepancyReportRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('Creating discrepancy report', { userId, warehouseId: request.warehouseId })

    const trx = await db.transaction()

    try {
      const report = await DiscrepancyReport.create(
        {
          inventoryOrderId: request.inventoryOrderId ?? null,
          pallet: request.pallet ?? null,
          reason: request.reason,
          warehouseId: request.warehouseId,
          description: request.description ?? '',
          status: DiscrepancyReportStatus.PENDING,
          createdBy: userId,
          warehouseSupervisor: request.warehouseSupervisorId,
        },
        { client: trx }
      )

      const validItems = request.items.filter(
        (item) => (item.semiDamaged || 0) + (item.damaged || 0) > 0
      )

      if (validItems.length === 0) {
        throw new Error(
          'At least one item with quantity greater than 0 is required for a discrepancy report'
        )
      }

      for (const item of validItems) {
        const stock = await WarehouseStock.query({ client: trx })
          .where('warehouse_id', request.warehouseId)
          .where('variation_id', item.variationId)
          .preload('variation')
          .preload('warehouse')
          .first()

        const variationName = stock?.variation?.name || `Item #${item.variationId}`
        const warehouseName = stock?.warehouse?.name || 'Selected Warehouse'

        if (item.sourceSupply === 'semi_damaged') {
          const availableSemiDamaged = stock?.semiDamaged ?? 0
          const required = item.damaged || 0

          if (availableSemiDamaged < required) {
            throw new InsufficientStockException(
              warehouseName,
              variationName,
              SupplyType.SEMI_DAMAGED,
              availableSemiDamaged,
              required
            )
          }
        } else {
          const availableGood = stock?.good ?? 0
          const required = (item.semiDamaged || 0) + (item.damaged || 0)

          if (availableGood < required) {
            throw new InsufficientStockException(
              warehouseName,
              variationName,
              SupplyType.GOOD,
              availableGood,
              required
            )
          }
        }

        await DiscrepancyReportItem.create(
          {
            discrepancyReportId: report.id,
            variationId: item.variationId,
            status: item.status ?? 1,
            semiDamaged: item.semiDamaged,
            damaged: item.damaged,
            sourceSupply: item.sourceSupply ?? 'good',
          },
          { client: trx }
        )
      }

      // Handle attachments via mapping IDs to resourceId
      if (request.attachmentIds && request.attachmentIds.length > 0) {
        if (request.attachmentIds.length > 8) {
          throw new Error('Maximum of 8 attachments allowed')
        }
        for (const fileId of request.attachmentIds) {
          const file = await File.findOrFail(fileId)
          file.useTransaction(trx).merge({
            resourceId: report.id,
            resourceType: FileResourceType.DISCREPANCY_REPORT,
          })
          await file.save()
        }
      }

      await trx.commit()

      if (actor) {
        await this.audit.log(actor, {
          event: 'discrepancy_report.created',
          auditableType: 'DiscrepancyReport',
          auditableId: report.id,
          newValues: report.toJSON(),
          ctx,
        })
      }

      logger.info('Discrepancy report created', { reportId: report.id })
      return await this.getDiscrepancyReport(report.id)
    } catch (error) {
      await trx.rollback()
      logger.error('Failed to create discrepancy report', { error })
      throw error
    }
  }

  async updateDiscrepancyReport(
    id: string,
    request: UpdateDiscrepancyReportRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('Updating discrepancy report', { id })

    const report = await DiscrepancyReport.findOrFail(id)
    const oldValues = report.toJSON()

    if (
      report.status !== DiscrepancyReportStatus.PENDING &&
      report.status !== DiscrepancyReportStatus.PENDING_RECEIPT
    ) {
      throw new Error('Only pending discrepancy reports can be updated')
    }

    const trx = await db.transaction()

    try {
      report.useTransaction(trx).merge({
        inventoryOrderId:
          request.inventoryOrderId !== undefined
            ? request.inventoryOrderId
            : report.inventoryOrderId,
        pallet: request.pallet !== undefined ? request.pallet : report.pallet,
        reason: request.reason !== undefined ? request.reason : report.reason,
        warehouseId: request.warehouseId !== undefined ? request.warehouseId : report.warehouseId,
        description: request.description !== undefined ? request.description : report.description,
        warehouseSupervisor:
          request.warehouseSupervisorId !== undefined
            ? request.warehouseSupervisorId
            : report.warehouseSupervisor,
      })
      await report.save()

      if (request.items) {
        await DiscrepancyReportItem.query({ client: trx })
          .where('discrepancy_report_id', report.id)
          .delete()

        const targetWarehouseId = request.warehouseId ?? report.warehouseId

        for (const item of request.items) {
          const stock = await WarehouseStock.query({ client: trx })
            .where('warehouse_id', targetWarehouseId)
            .where('variation_id', item.variationId)
            .preload('variation')
            .preload('warehouse')
            .first()

          const variationName = stock?.variation?.name || `Item #${item.variationId}`
          const warehouseName = stock?.warehouse?.name || 'Selected Warehouse'

          if (item.sourceSupply === 'semi_damaged') {
            const availableSemiDamaged = stock?.semiDamaged ?? 0
            const required = item.damaged || 0

            if (availableSemiDamaged < required) {
              throw new InsufficientStockException(
                warehouseName,
                variationName,
                SupplyType.SEMI_DAMAGED,
                availableSemiDamaged,
                required
              )
            }
          } else {
            const availableGood = stock?.good ?? 0
            const required = (item.semiDamaged || 0) + (item.damaged || 0)

            if (availableGood < required) {
              throw new InsufficientStockException(
                warehouseName,
                variationName,
                SupplyType.GOOD,
                availableGood,
                required
              )
            }
          }

          await DiscrepancyReportItem.create(
            {
              discrepancyReportId: report.id,
              variationId: item.variationId,
              status: item.status ?? 1,
              semiDamaged: item.semiDamaged,
              damaged: item.damaged,
              sourceSupply: item.sourceSupply ?? 'good',
            },
            { client: trx }
          )
        }
      }

      if (request.attachmentIds) {
        if (request.attachmentIds.length > 8) {
          throw new Error('Maximum of 8 attachments allowed')
        }

        // Dissociate old files
        await File.query({ client: trx })
          .where('resource_id', report.id)
          .where('resource_type', FileResourceType.DISCREPANCY_REPORT)
          .update({ resourceId: null, resourceType: null })

        // Link new files
        for (const fileId of request.attachmentIds) {
          const file = await File.findOrFail(fileId)
          file.useTransaction(trx).merge({
            resourceId: report.id,
            resourceType: FileResourceType.DISCREPANCY_REPORT,
          })
          await file.save()
        }
      }

      await trx.commit()

      if (actor) {
        await this.audit.log(actor, {
          event: 'discrepancy_report.updated',
          auditableType: 'DiscrepancyReport',
          auditableId: report.id,
          oldValues,
          newValues: report.toJSON(),
          ctx,
        })
      }

      logger.info('Discrepancy report updated', { reportId: report.id })
      return await this.getDiscrepancyReport(report.id)
    } catch (error) {
      await trx.rollback()
      logger.error('Failed to update discrepancy report', { id, error })
      throw error
    }
  }

  async deleteDiscrepancyReport(id: string, actor: User, ctx?: HttpContext) {
    logger.info('Deleting discrepancy report', { id })

    const report = await DiscrepancyReport.findOrFail(id)
    const oldValues = report.toJSON()

    if (report.status !== DiscrepancyReportStatus.PENDING) {
      throw new Error('Only pending discrepancy reports can be deleted')
    }

    if (actor.id !== report.createdBy) {
      throw new Error('Pending discrepancy reports cannot be deleted by other users')
    }

    const trx = await db.transaction()

    try {
      await File.query({ client: trx })
        .where('resource_id', report.id)
        .where('resource_type', FileResourceType.DISCREPANCY_REPORT)
        .update({ resourceId: null, resourceType: null })

      await DiscrepancyReportItem.query({ client: trx })
        .where('discrepancy_report_id', report.id)
        .delete()

      await report.useTransaction(trx).delete()
      await trx.commit()

      if (actor) {
        await this.audit.log(actor, {
          event: 'discrepancy_report.deleted',
          auditableType: 'DiscrepancyReport',
          auditableId: report.id,
          oldValues,
          ctx,
        })
      }

      logger.info('Discrepancy report deleted', { reportId: id })
      return true
    } catch (error) {
      await trx.rollback()
      logger.error('Failed to delete discrepancy report', { id, error })
      throw error
    }
  }

  async approveDiscrepancyReport(
    id: string,
    reviewerId: string,
    remarks: string | undefined,
    actor?: User,
    ctx?: HttpContext,
    transaction?: TransactionClientContract
  ) {
    logger.info('Approving discrepancy report', { id, reviewerId })

    const report = await DiscrepancyReport.findOrFail(id)
    const oldValues = report.toJSON()

    if (report.status === DiscrepancyReportStatus.PENDING_RECEIPT && !transaction) {
      throw new Error(
        'Discrepancy reports linked to an inventory order confirmation must be approved through the receiving finalization process.'
      )
    }

    if (
      report.status !== DiscrepancyReportStatus.PENDING &&
      report.status !== DiscrepancyReportStatus.PENDING_RECEIPT
    ) {
      throw new Error('Only pending discrepancy reports can be approved')
    }

    const ownsTransaction = !transaction
    const trx = transaction || (await db.transaction())

    try {
      const items = await DiscrepancyReportItem.query({ client: trx }).where(
        'discrepancy_report_id',
        report.id
      )

      await report.load('inventoryOrder')
      const reportRefId = report.inventoryOrder?.name
        ? `DR-${report.inventoryOrder.name}`
        : `DR-${report.id.slice(0, 8).toUpperCase()}`

      for (const item of items) {
        if (item.sourceSupply === 'semi_damaged') {
          if (item.damaged <= 0) continue

          const stock = await WarehouseStock.query({ client: trx })
            .where('warehouse_id', report.warehouseId)
            .where('variation_id', item.variationId)
            .preload('variation')
            .preload('warehouse')
            .first()

          const semiDamagedStock = stock?.semiDamaged ?? 0
          if (semiDamagedStock < item.damaged) {
            throw new InsufficientStockException(
              stock?.warehouse?.name || 'Warehouse',
              stock?.variation?.name || `Item #${item.variationId}`,
              SupplyType.SEMI_DAMAGED,
              semiDamagedStock,
              item.damaged
            )
          }

          // Deduct from SEMI_DAMAGED stock
          await this.stocks.updateStock(
            report.warehouseId,
            item.variationId,
            -item.damaged,
            SupplyType.SEMI_DAMAGED,
            StockMovementTransaction.ADJUSTMENT,
            StockMovementReference.DiscrepancyReport,
            reportRefId,
            trx
          )

          // Credit DAMAGED stock
          await this.stocks.updateStock(
            report.warehouseId,
            item.variationId,
            item.damaged,
            SupplyType.DAMAGED,
            StockMovementTransaction.ADJUSTMENT,
            StockMovementReference.DiscrepancyReport,
            reportRefId,
            trx
          )
        } else {
          // GOOD stock source
          const totalDamaged = item.semiDamaged + item.damaged
          if (totalDamaged <= 0) continue

          const stock = await WarehouseStock.query({ client: trx })
            .where('warehouse_id', report.warehouseId)
            .where('variation_id', item.variationId)
            .preload('variation')
            .preload('warehouse')
            .first()

          const goodStock = stock?.good ?? 0
          if (goodStock < totalDamaged) {
            throw new InsufficientStockException(
              stock?.warehouse?.name || 'Warehouse',
              stock?.variation?.name || `Item #${item.variationId}`,
              SupplyType.GOOD,
              goodStock,
              totalDamaged
            )
          }

          // Deduct from GOOD stock
          await this.stocks.updateStock(
            report.warehouseId,
            item.variationId,
            -totalDamaged,
            SupplyType.GOOD,
            StockMovementTransaction.ADJUSTMENT,
            StockMovementReference.DiscrepancyReport,
            reportRefId,
            trx
          )

          // Credit SEMI_DAMAGED stock
          if (item.semiDamaged > 0) {
            await this.stocks.updateStock(
              report.warehouseId,
              item.variationId,
              item.semiDamaged,
              SupplyType.SEMI_DAMAGED,
              StockMovementTransaction.ADJUSTMENT,
              StockMovementReference.DiscrepancyReport,
              reportRefId,
              trx
            )
          }

          // Credit DAMAGED stock
          if (item.damaged > 0) {
            await this.stocks.updateStock(
              report.warehouseId,
              item.variationId,
              item.damaged,
              SupplyType.DAMAGED,
              StockMovementTransaction.ADJUSTMENT,
              StockMovementReference.DiscrepancyReport,
              reportRefId,
              trx
            )
          }
        }
      }

      // Re-evaluate customer order allocations for any variation where GOOD stock was reduced.
      // This triggers the deallocation pass in FulfillmentService which demotes order statuses
      // (e.g. FOR_PICKUP → AWAITING_STOCK) when the physical stock can no longer back them.
      const affectedVariationIds = new Set<number>(
        items
          .filter(
            (item) => item.sourceSupply !== 'semi_damaged' && item.semiDamaged + item.damaged > 0
          )
          .map((item) => item.variationId)
      )

      for (const variationId of affectedVariationIds) {
        logger.info(
          'DiscrepancyReportsService: Re-sweeping allocations for variation after GOOD stock reduction',
          { warehouseId: report.warehouseId, variationId }
        )
        await this.fulfillment.processAllocations(report.warehouseId, variationId, trx)
      }

      report.useTransaction(trx).merge({
        status: DiscrepancyReportStatus.APPROVED,
        completedBy: reviewerId,
        remarks: remarks ?? null,
      })
      await report.save()

      if (ownsTransaction) {
        await trx.commit()
      }

      if (actor) {
        await this.audit.log(actor, {
          event: 'discrepancy_report.approved',
          auditableType: 'DiscrepancyReport',
          auditableId: report.id,
          oldValues,
          newValues: report.toJSON(),
          ctx,
        })
      }

      logger.info('Discrepancy report approved', { reportId: report.id })
      return await this.getDiscrepancyReport(report.id)
    } catch (error) {
      if (ownsTransaction) {
        await trx.rollback()
      }
      logger.error('Failed to approve discrepancy report', { id, error })
      throw error
    }
  }

  async rejectDiscrepancyReport(
    id: string,
    reviewerId: string,
    remarks: string | undefined,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('Rejecting discrepancy report', { id, reviewerId })

    const report = await DiscrepancyReport.findOrFail(id)
    const oldValues = report.toJSON()

    if (report.status === DiscrepancyReportStatus.PENDING_RECEIPT) {
      throw new Error(
        'Discrepancy reports linked to an inventory order confirmation must be rejected through the receiving finalization process.'
      )
    }

    if (report.status !== DiscrepancyReportStatus.PENDING) {
      throw new Error('Only pending discrepancy reports can be rejected')
    }

    report.merge({
      status: DiscrepancyReportStatus.REJECTED,
      completedBy: reviewerId,
      remarks: remarks ?? null,
    })
    await report.save()

    if (actor) {
      await this.audit.log(actor, {
        event: 'discrepancy_report.rejected',
        auditableType: 'DiscrepancyReport',
        auditableId: report.id,
        oldValues,
        newValues: report.toJSON(),
        ctx,
      })
    }

    logger.info('Discrepancy report rejected', { reportId: report.id })
    return await this.getDiscrepancyReport(report.id)
  }
}
