import { DateTime } from 'luxon'
import logger from '@adonisjs/core/services/logger'
import db from '@adonisjs/lucid/services/db'
import InventorySnapshot from '#models/inventory_snapshot'
import InventorySnapshotItem from '#models/inventory_snapshot_item'
import WarehouseStock from '#models/warehouse_stock'
import Warehouse from '#models/warehouse'
import { type InventoryIndexRequest } from '@pentacore/validators/inventory/inventory_index_params.validator.js'
import { InventoryReportTime, InventoryStatus } from '@pentacore/models'
import emitter from '@adonisjs/core/services/emitter'

export default class InventorySnapshotService {
  async createSnapshot(
    warehouseId: string,
    date: DateTime = DateTime.now(),
    time: InventoryReportTime
  ) {
    logger.info('Create new snapshot', { warehouseId, date: date.toISO() })
    const snapshotDate = date.startOf('day')
    const snapshotDateSQL = snapshotDate.toSQLDate()

    if (!snapshotDateSQL) {
      throw new Error(`Invalid snapshot date for warehouse ${warehouseId}`)
    }

    const stocks = await WarehouseStock.query().where('warehouse_id', warehouseId)

    const snapshot = await db.transaction(async (trx) => {
      const result = await trx.rawQuery(
        `INSERT INTO inventory_snapshots (warehouse_id, snapshot_date, time, created_at, updated_at)
       VALUES (?, ?, ?, NOW(), NOW())
       ON CONFLICT (warehouse_id, snapshot_date, time) DO NOTHING
       RETURNING id`,
        [warehouseId, snapshotDateSQL, time]
      )

      if (result.rows.length === 0) {
        logger.warn(`Snapshot already exists for warehouse ${warehouseId} on ${snapshotDateSQL}`)
        return InventorySnapshot.query()
          .where('warehouse_id', warehouseId)
          .where('snapshot_date', snapshotDateSQL)
          .where('time', time)
          .firstOrFail()
      }

      const newSnapshot = await InventorySnapshot.findOrFail(result.rows[0].id, { client: trx })

      const items = stocks.map((stock) => ({
        snapshotId: newSnapshot.id,
        variationId: stock.variationId,
        good: stock.good,
        semiDamaged: stock.semiDamaged,
        damaged: stock.damaged,
        reserved: stock.reserved,
        criticalLevel: stock.criticalLevel,
        lowStockLevel: stock.lowStockLevel,
        isActive: stock.isActive,
      }))

      if (items.length > 0) {
        await InventorySnapshotItem.createMany(items, { client: trx })
      }

      return newSnapshot
    })

    logger.info(`Created snapshot for warehouse ${warehouseId} on ${snapshotDateSQL}`)

    if (time === InventoryReportTime.OPENING) {
      logger.info(
        `Emitting opening snapshot created event for warehouse ${warehouseId} on ${snapshotDateSQL}`
      )
      await emitter.emit('inventory:opening_inventory_snapshot_created', snapshot)
    } else {
      logger.info(
        `Emitting closing snapshot created event for warehouse ${warehouseId} on ${snapshotDateSQL}`
      )
      await emitter.emit('inventory:closing_snapshot_created', snapshot)
    }

    return snapshot
  }

  async createDailySnapshots(time: InventoryReportTime) {
    const warehouses = await Warehouse.query().select('id')
    const date = DateTime.now()
      .startOf('day')
      .set({
        hour: time === InventoryReportTime.OPENING ? 7 : 17,
        minute: 0,
        second: 0,
        millisecond: 0,
      })

    logger.info(`Creating inventory snapshots for ${warehouses.length} warehouses`, date)

    const results = await Promise.allSettled(
      warehouses.map((warehouse) => this.createSnapshot(warehouse.id, date, time))
    )

    const successful = results.filter((r) => r.status === 'fulfilled').length
    const failed = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected')

    failed.forEach((r) => logger.error(`Snapshot creation failed: ${r.reason}`))

    logger.info(`Daily snapshots completed: ${successful} successful, ${failed.length} failed`)

    return { successful, failed: failed.length }
  }

  async getStockAtDate(
    warehouseId: string,
    request: InventoryIndexRequest,
    includeSummary: boolean = false
  ) {
    logger.info(`Retrieving stock for warehouse ${warehouseId} at date ${request.date}`)

    if (!request.date) {
      logger.info('No date provided, fetching current stock levels')
      throw Error('Date is required to fetch stock at a specific date')
    }

    const closingDate = DateTime.fromJSDate(request.date).set({
      hour: 17,
      minute: 0,
      second: 0,
      millisecond: 0,
    })

    const dateString = closingDate.toSQLDate()

    if (!dateString) {
      throw Error('Invalid date')
    }

    const snapshot = await InventorySnapshot.query()
      .where('warehouse_id', warehouseId)
      .where('snapshot_date', dateString)
      .where('time', request.time ?? InventoryReportTime.CLOSING)
      .orderBy('time', 'desc')
      .firstOrFail()

    const query = InventorySnapshotItem.query()
      .where('snapshot_id', snapshot.id)
      .preload('variation', (variationQuery) => {
        variationQuery
          .select('id', 'name', 'sku', 'productId')
          .preload('product', (productQuery) => {
            productQuery.select('id', 'name', 'categoryId').preload('category')
          })
      })

    let summary = null

    if (includeSummary) {
      const summaryQueryBuilder = InventorySnapshotItem.query().where('snapshot_id', snapshot.id)

      if (request.category) {
        summaryQueryBuilder.whereHas('variation', (variationQuery) => {
          variationQuery.whereHas('product', (productQuery) => {
            productQuery.where('category_id', request.category!)
          })
        })
      }

      if (request.subCategory) {
        summaryQueryBuilder.whereHas('variation', (variationQuery) => {
          variationQuery.whereHas('product', (productQuery) => {
            productQuery.where('sub_category_id', request.subCategory!)
          })
        })
      }

      if (request.query) {
        summaryQueryBuilder.whereHas('variation', (variationQuery) => {
          variationQuery
            .whereILike('sku', `%${request.query}%`)
            .orWhereILike('name', `%${request.query}%`)
            .orWhereHas('product', (productQuery) => {
              productQuery.whereILike('name', `%${request.query}%`)
            })
        })
      }

      const summaryQuery = await summaryQueryBuilder
        .select([
          db.raw('count(case when is_active = true then 1 end) as active'),
          db.raw('count(case when is_active = false then 1 end) as inactive'),
          db.raw(
            'count(case when is_active = true and (good + semi_damaged + damaged - reserved) > 0 and (good + semi_damaged + damaged - reserved) <= critical_level then 1 end) as critical'
          ),
          db.raw(
            'count(case when is_active = true and (good + semi_damaged + damaged - reserved) > critical_level and (good + semi_damaged + damaged - reserved) <= low_stock_level then 1 end) as low_stock'
          ),
          db.raw(
            'count(case when is_active = true and (good + semi_damaged + damaged - reserved) <= 0 then 1 end) as out_of_stock'
          ),
        ])
        .first()

      summary = {
        active: Number(summaryQuery?.$extras?.active || 0),
        inactive: Number(summaryQuery?.$extras?.inactive || 0),
        critical: Number(summaryQuery?.$extras?.critical || 0),
        lowStock: Number(summaryQuery?.$extras?.low_stock || 0),
        outOfStock: Number(summaryQuery?.$extras?.out_of_stock || 0),
      }
    }

    if (request.query) {
      query.whereHas('variation', (variationQuery) => {
        variationQuery
          .whereILike('sku', `%${request.query}%`)
          .orWhereILike('name', `%${request.query}%`)
          .orWhereHas('product', (productQuery) => {
            productQuery.whereILike('name', `%${request.query}%`)
          })
      })
    }

    if (request.status && request.status.length > 0) {
      logger.info(`Filtering snapshot inventory by statuses: ${request.status.join(', ')}`)
      query.where((builder) => {
        for (const status of request.status!) {
          builder.orWhere((subQuery) => this.applyStatusFilter(subQuery, status))
        }
      })
    }

    if (request.category) {
      logger.info(`Filtering snapshot inventory by category_id: ${request.category}`)
      query.whereHas('variation', (variationQuery) => {
        variationQuery.whereHas('product', (productQuery) => {
          productQuery.where('category_id', request.category!)
        })
      })
    }

    if (request.subCategory) {
      logger.info(`Filtering snapshot inventory by sub_category_id: ${request.subCategory}`)
      query.whereHas('variation', (variationQuery) => {
        variationQuery.whereHas('product', (productQuery) => {
          productQuery.where('sub_category_id', request.subCategory!)
        })
      })
    }

    query.orderByRaw(`
      CASE
        WHEN is_active = false THEN 5
        WHEN (good + semi_damaged + damaged - reserved) <= 0 THEN 1
        WHEN (good + semi_damaged + damaged - reserved) <= critical_level THEN 2
        WHEN (good + semi_damaged + damaged - reserved) <= low_stock_level THEN 3
        ELSE 4
      END ASC
    `)

    const items = await query.paginate(request.page, request.pageSize)

    logger.info(
      `Retrieved ${items.total} items for warehouse ${warehouseId} at date ${request.date}`
    )

    const response: any = {
      snapshot: {
        id: snapshot.id,
        warehouseId: snapshot.warehouseId,
      },
      ...items.toJSON(),
    }

    if (summary) {
      response.summary = summary
    }

    return response
  }

  private applyStatusFilter(query: any, status: InventoryStatus) {
    const availableExpr = '(good + semi_damaged + damaged - reserved)'

    switch (status) {
      case InventoryStatus.OUT_OF_STOCK:
        query.where('is_active', true).whereRaw(`${availableExpr} <= 0`)
        break
      case InventoryStatus.CRITICAL:
        query
          .where('is_active', true)
          .whereRaw(`${availableExpr} > 0`)
          .whereRaw(`${availableExpr} <= critical_level`)
        break
      case InventoryStatus.LOW_STOCK:
        query
          .where('is_active', true)
          .whereRaw(`${availableExpr} > critical_level`)
          .whereRaw(`${availableExpr} <= low_stock_level`)
        break
      case InventoryStatus.IN_STOCK:
        query.where('is_active', true).whereRaw(`${availableExpr} > low_stock_level`)
        break
      case InventoryStatus.UNAVAILABLE:
        query.where('is_active', false)
        break
    }
  }
}
