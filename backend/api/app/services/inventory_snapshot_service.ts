import { DateTime } from 'luxon'
import logger from '@adonisjs/core/services/logger'
import db from '@adonisjs/lucid/services/db'
import InventorySnapshot from '#models/inventory_snapshot'
import InventorySnapshotItem from '#models/inventory_snapshot_item'
import WarehouseStock from '#models/warehouse_stock'
import Warehouse from '#models/warehouse'
import { type InventoryIndexRequest } from '@pentacore/validators/inventory/inventory_index_params.validator.js'
import { InventoryReportTime } from '@pentacore/models'
import emitter from '@adonisjs/core/services/emitter'

export default class InventorySnapshotService {
  async createSnapshot(
    warehouseId: string,
    date: DateTime = DateTime.now(),
    time: InventoryReportTime
  ) {
    logger.info('Create new snapshot', { warehouseId, date: date.toISO() })
    const snapshotDate = date.startOf('day')

    const jsDate = date.toJSDate()

    const existing = await InventorySnapshot.query()
      .where('warehouse_id', warehouseId)
      .where('snapshotDate', jsDate)
      .first()

    if (existing) {
      logger.warn(
        `Snapshot already exists for warehouse ${warehouseId} on ${snapshotDate.toISODate()}`
      )
      return existing
    }

    const stocks = await WarehouseStock.query().where('warehouse_id', warehouseId)

    const snapshot = await db.transaction(async (trx) => {
      const newSnapshot = await InventorySnapshot.create(
        {
          warehouseId,
          snapshotDate,
        },
        { client: trx }
      )

      const items = stocks.map((stock) => ({
        snapshotId: newSnapshot.id,
        variationId: stock.variationId,
        good: stock.good,
        semiDamaged: stock.semiDamaged,
        time: time,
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

    logger.info(`Created snapshot for warehouse ${warehouseId} on ${snapshotDate.toISODate()}`)
    if (time === InventoryReportTime.OPENING) {
      logger.info(
        `Emitting opening snapshot created event for warehouse ${warehouseId} on ${snapshotDate.toISODate()}`
      )
      await emitter.emit('inventory:opening_inventory_snapshot_created', snapshot)
    } else {
      logger.info(
        `Emitting closing snapshot created event for warehouse ${warehouseId} on ${snapshotDate.toISODate()}`
      )
      await emitter.emit('inventory:closing_snapshot_created', snapshot)
    }
    return snapshot
  }

  async createDailySnapshots(time: InventoryReportTime) {
    const warehouses = await Warehouse.query().select('id')
    const date = DateTime.now().set({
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
    const failed = results.filter((r) => r.status === 'rejected').length

    logger.info(`Daily snapshots completed: ${successful} successful, ${failed} failed`, date)

    return { successful, failed }
  }

  async getStockAtDate(warehouseId: string, request: InventoryIndexRequest) {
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
      .orderBy('date', 'desc')
      .preload('items')
      .firstOrFail()

    const query = InventorySnapshotItem.query().where('snapshot_id', snapshot.id)

    if (request.query) {
      query.whereILike('variation_id', `%${request.query}%`)
    }

    const items = await query.paginate(request.page, 20)

    logger.info(
      `Retrieved ${items.total} items for warehouse ${warehouseId} at date ${request.date}`
    )

    logger.info(
      `Retrieved ${items.total} items for warehouse ${warehouseId} at date ${request.date}`
    )

    return {
      snapshot: {
        id: snapshot.id,
        warehouseId: snapshot.warehouseId,
      },
      items,
    }
  }
}
