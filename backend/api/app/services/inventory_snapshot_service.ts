import { DateTime } from 'luxon'
import logger from '@adonisjs/core/services/logger'
import db from '@adonisjs/lucid/services/db'
import InventorySnapshot from '#models/inventory_snapshot'
import InventorySnapshotItem from '#models/inventory_snapshot_item'
import WarehouseStock from '#models/warehouse_stock'
import Warehouse from '#models/warehouse'
import StockMovement from '#models/stock_movement'
import { type InventoryIndexRequest } from '@pentacore/validators/inventory/inventory_index_params.validator.js'
import { InventoryReportTime, InventoryStatus, ProductType } from '@pentacore/models'
import emitter from '@adonisjs/core/services/emitter'

export interface CategorySummaryItem {
  categoryId: number | null
  categoryName: string
  skuCount: number
  totalGood: number
  totalDamaged: number
  totalSemiDamaged: number
  totalUnits: number
  inStock: number
  lowStock: number
  critical: number
  outOfStock: number
  backorder: number
  slowMoving: number
  inactive: number
}

export default class InventorySnapshotService {
  private async upsertSnapshot(
    warehouseId: string,
    snapshotDateSQL: string,
    time: InventoryReportTime,
    stocks: WarehouseStock[],
    trx: any
  ): Promise<InventorySnapshot> {
    const result = await trx.rawQuery(
      `INSERT INTO inventory_snapshots (warehouse_id, snapshot_date, time, created_at, updated_at)
       VALUES (?, ?, ?, NOW(), NOW())
       ON CONFLICT (warehouse_id, snapshot_date, time) DO NOTHING
       RETURNING id`,
      [warehouseId, snapshotDateSQL, time]
    )

    if (result.rows.length === 0) {
      logger.warn(
        `Snapshot already exists for warehouse ${warehouseId} on ${snapshotDateSQL} (${time})`
      )
      return InventorySnapshot.query({ client: trx })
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
  }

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
      return this.upsertSnapshot(warehouseId, snapshotDateSQL, time, stocks, trx)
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

  async createMidnightSnapshots(referenceDate?: DateTime) {
    const now = (referenceDate ?? DateTime.now()).setZone('Asia/Manila').startOf('day')
    const yesterday = now.minus({ days: 1 })

    const todaySQL = now.toSQLDate()
    const yesterdaySQL = yesterday.toSQLDate()

    if (!todaySQL || !yesterdaySQL) {
      throw new Error('Invalid snapshot dates')
    }

    const warehouses = await Warehouse.query().select('id')
    logger.info(`Creating midnight inventory snapshots for ${warehouses.length} warehouses`, {
      yesterdaySQL,
      todaySQL,
    })

    const results = await Promise.allSettled(
      warehouses.map(async (wh) => {
        const stocks = await WarehouseStock.query().where('warehouse_id', wh.id)

        const [closingSnapshot, openingSnapshot] = await db.transaction(async (trx) => {
          const closing = await this.upsertSnapshot(
            wh.id,
            yesterdaySQL,
            InventoryReportTime.CLOSING,
            stocks,
            trx
          )
          const opening = await this.upsertSnapshot(
            wh.id,
            todaySQL,
            InventoryReportTime.OPENING,
            stocks,
            trx
          )
          return [closing, opening]
        })

        try {
          await emitter.emit('inventory:closing_snapshot_created', closingSnapshot)
        } catch (err) {
          logger.error(`Failed to emit closing snapshot event for warehouse ${wh.id}`, err)
        }

        try {
          await emitter.emit('inventory:opening_inventory_snapshot_created', openingSnapshot)
        } catch (err) {
          logger.error(`Failed to emit opening snapshot event for warehouse ${wh.id}`, err)
        }

        return { warehouseId: wh.id, closingId: closingSnapshot.id, openingId: openingSnapshot.id }
      })
    )

    const successful = results.filter((r) => r.status === 'fulfilled').length
    const failed = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected')

    failed.forEach((r) => logger.error(`Midnight snapshot creation failed: ${r.reason}`))

    logger.info(`Midnight snapshots completed: ${successful} successful, ${failed.length} failed`)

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

    const closingDate = DateTime.fromJSDate(request.date).setZone('Asia/Manila').startOf('day')
    const dateString = closingDate.toSQLDate()

    if (!dateString) {
      throw Error('Invalid date')
    }

    const snapshot = await InventorySnapshot.query()
      .where('warehouse_id', warehouseId)
      .where('snapshot_date', dateString)
      .where('time', request.time ?? InventoryReportTime.CLOSING)
      .orderBy('time', 'desc')
      .first()

    if (!snapshot) {
      logger.info(`No snapshot found for warehouse ${warehouseId} at date ${dateString}`)
      const emptyResponse: any = {
        data: [],
        meta: {
          total: 0,
          perPage: request.pageSize,
          currentPage: request.page,
          lastPage: 1,
          firstPage: 1,
        },
        snapshot: null,
      }
      if (includeSummary) {
        emptyResponse.summary = {
          inStock: 0,
          inactive: 0,
          critical: 0,
          lowStock: 0,
          outOfStock: 0,
          backorder: 0,
          slowMoving: 0,
          needsFulfillment: 0,
        }
      }
      return emptyResponse
    }

    const query = InventorySnapshotItem.query()
      .where('inventory_snapshot_items.snapshot_id', snapshot.id)
      .preload('variation', (variationQuery) => {
        variationQuery
          .select('id', 'name', 'sku', 'productId', 'buyingPrice')
          .preload('product', (productQuery) => {
            productQuery
              .select('id', 'name', 'type', 'categoryId', 'subCategoryId')
              .preload('category')
          })
      })

    const dayStart = closingDate.startOf('day').toJSDate()
    const dayEnd = closingDate.endOf('day').toJSDate()

    const movementSubquerySql = `
      SELECT sm.variation_id,
             MAX(sm.created_at) AS last_movement_at,
             COUNT(*) AS movement_count_on_date,
             COALESCE(SUM(CASE WHEN sm.supply = 'good' THEN sm.quantity ELSE 0 END), 0) AS net_change_good,
             COALESCE(SUM(CASE WHEN sm.supply = 'damaged' THEN sm.quantity ELSE 0 END), 0) AS net_change_damaged,
             COALESCE(SUM(CASE WHEN sm.supply = 'semi damaged' THEN sm.quantity ELSE 0 END), 0) AS net_change_semi_damaged
      FROM stock_movements sm
      WHERE sm.warehouse_id = ?
        AND sm.created_at >= ?
        AND sm.created_at <= ?
      GROUP BY sm.variation_id
    `

    query
      .joinRaw(
        `LEFT JOIN (${movementSubquerySql}) AS day_m ON day_m.variation_id = inventory_snapshot_items.variation_id`,
        [warehouseId, dayStart, dayEnd]
      )
      .select(
        'inventory_snapshot_items.*',
        db.raw(
          'CASE WHEN day_m.last_movement_at IS NOT NULL THEN true ELSE false END AS has_movement_on_date'
        ),
        db.raw('day_m.last_movement_at AS last_movement_on_date_at'),
        db.raw('COALESCE(day_m.movement_count_on_date, 0) AS movement_count_on_date'),
        db.raw('COALESCE(day_m.net_change_good, 0) AS net_change_on_date'),
        db.raw(
          '(inventory_snapshot_items.good - COALESCE(day_m.net_change_good, 0)) AS start_of_date_good'
        ),
        db.raw('COALESCE(day_m.net_change_damaged, 0) AS net_change_damaged_on_date'),
        db.raw(
          '(inventory_snapshot_items.damaged - COALESCE(day_m.net_change_damaged, 0)) AS start_of_date_damaged'
        ),
        db.raw('COALESCE(day_m.net_change_semi_damaged, 0) AS net_change_semi_damaged_on_date'),
        db.raw(
          '(inventory_snapshot_items.semi_damaged - COALESCE(day_m.net_change_semi_damaged, 0)) AS start_of_date_semi_damaged'
        )
      )

    let summary = null

    if (includeSummary) {
      const summaryQueryBuilder = InventorySnapshotItem.query()
        .where('inventory_snapshot_items.snapshot_id', snapshot.id)
        .join('variations', 'variations.id', 'inventory_snapshot_items.variation_id')
        .join('products', 'products.id', 'variations.product_id')

      if (request.category) {
        summaryQueryBuilder.where('products.category_id', request.category)
      }

      if (request.subCategory) {
        summaryQueryBuilder.where('products.sub_category_id', request.subCategory)
      }

      if (request.query) {
        summaryQueryBuilder.where((b) =>
          b
            .whereILike('variations.sku', `%${request.query}%`)
            .orWhereILike('variations.name', `%${request.query}%`)
            .orWhereILike('products.name', `%${request.query}%`)
        )
      }

      if (request.type) {
        summaryQueryBuilder.where('products.type', request.type)
      }

      if (request.hasMovement) {
        summaryQueryBuilder.joinRaw(
          `JOIN (${movementSubquerySql}) AS day_m ON day_m.variation_id = inventory_snapshot_items.variation_id`,
          [warehouseId, dayStart, dayEnd]
        )
      }

      const avail =
        '(inventory_snapshot_items.good + inventory_snapshot_items.semi_damaged + inventory_snapshot_items.damaged - inventory_snapshot_items.reserved)'
      const isSlow = `products.type = '${ProductType.SLOW}'`
      const isNotSlow = `(products.type != '${ProductType.SLOW}' OR products.type IS NULL)`

      const summaryQuery = await summaryQueryBuilder
        .select([
          db.raw(
            `count(case when inventory_snapshot_items.is_active = true and ${avail} < 0 then 1 end) as backorder`
          ),
          db.raw(
            `count(case when inventory_snapshot_items.is_active = true and ${isSlow} and ${avail} >= 0 then 1 end) as slow_moving`
          ),
          db.raw(
            `count(case when inventory_snapshot_items.is_active = true and ${isNotSlow} and ${avail} > inventory_snapshot_items.low_stock_level then 1 end) as in_stock`
          ),
          db.raw(
            `count(case when inventory_snapshot_items.is_active = true and ${isNotSlow} and ${avail} > inventory_snapshot_items.critical_level and ${avail} <= inventory_snapshot_items.low_stock_level then 1 end) as low_stock`
          ),
          db.raw(
            `count(case when inventory_snapshot_items.is_active = true and ${isNotSlow} and ${avail} > 0 and ${avail} <= inventory_snapshot_items.critical_level then 1 end) as critical`
          ),
          db.raw(
            `count(case when inventory_snapshot_items.is_active = true and ${isNotSlow} and ${avail} = 0 then 1 end) as out_of_stock`
          ),
          db.raw(
            'count(case when inventory_snapshot_items.is_active = false then 1 end) as inactive'
          ),
        ])
        .first()

      summary = {
        inStock: Number(summaryQuery?.$extras?.in_stock || 0),
        inactive: Number(summaryQuery?.$extras?.inactive || 0),
        critical: Number(summaryQuery?.$extras?.critical || 0),
        lowStock: Number(summaryQuery?.$extras?.low_stock || 0),
        outOfStock: Number(summaryQuery?.$extras?.out_of_stock || 0),
        backorder: Number(summaryQuery?.$extras?.backorder || 0),
        slowMoving: Number(summaryQuery?.$extras?.slow_moving || 0),
        needsFulfillment: Number(summaryQuery?.$extras?.backorder || 0),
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

    if (request.type) {
      logger.info(`Filtering snapshot inventory by type: ${request.type}`)
      query.whereHas('variation', (variationQuery) => {
        variationQuery.whereHas('product', (productQuery) => {
          productQuery.where('type', request.type!)
        })
      })
    }

    if (request.hasMovement) {
      logger.info('Filtering snapshot inventory by movement on date')
      query.whereRaw('day_m.last_movement_at IS NOT NULL')
    }

    query.orderByRaw(`
      CASE WHEN day_m.last_movement_at IS NOT NULL THEN 0 ELSE 1 END ASC,
      day_m.last_movement_at DESC NULLS LAST,
      CASE
        WHEN inventory_snapshot_items.is_active = false THEN 5
        WHEN (inventory_snapshot_items.good + inventory_snapshot_items.semi_damaged + inventory_snapshot_items.damaged - inventory_snapshot_items.reserved) <= 0 THEN 1
        WHEN (inventory_snapshot_items.good + inventory_snapshot_items.semi_damaged + inventory_snapshot_items.damaged - inventory_snapshot_items.reserved) <= inventory_snapshot_items.critical_level THEN 2
        WHEN (inventory_snapshot_items.good + inventory_snapshot_items.semi_damaged + inventory_snapshot_items.damaged - inventory_snapshot_items.reserved) <= inventory_snapshot_items.low_stock_level THEN 3
        ELSE 4
      END ASC
    `)

    const items = await query.paginate(request.page, request.pageSize)

    logger.info(
      `Retrieved ${items.total} items for warehouse ${warehouseId} at date ${request.date}`
    )

    for (const item of items) {
      item.$extras.hasMovementOnDate = Boolean(item.$extras.has_movement_on_date)
      item.$extras.lastMovementOnDateAt = item.$extras.last_movement_on_date_at ?? null
      item.$extras.movementCountOnDate = Number(item.$extras.movement_count_on_date ?? 0)
      item.$extras.netChangeOnDate = Number(item.$extras.net_change_on_date ?? 0)
      item.$extras.startOfDateGood = Number(item.$extras.start_of_date_good ?? item.good ?? 0)
      item.$extras.netChangeDamagedOnDate = Number(item.$extras.net_change_damaged_on_date ?? 0)
      item.$extras.startOfDateDamaged = Number(
        item.$extras.start_of_date_damaged ?? item.damaged ?? 0
      )
      item.$extras.netChangeSemiDamagedOnDate = Number(
        item.$extras.net_change_semi_damaged_on_date ?? 0
      )
      item.$extras.startOfDateSemiDamaged = Number(
        item.$extras.start_of_date_semi_damaged ?? item.semiDamaged ?? 0
      )
    }

    const serialized = items.toJSON()
    const response: any = {
      snapshot: {
        id: snapshot.id,
        warehouseId: snapshot.warehouseId,
      },
      meta: serialized.meta,
      data: items.map((item) => ({
        ...item.toJSON(),
        hasMovementOnDate: item.$extras.hasMovementOnDate,
        has_movement_on_date: item.$extras.has_movement_on_date,
        lastMovementOnDateAt: item.$extras.lastMovementOnDateAt,
        last_movement_on_date_at: item.$extras.last_movement_on_date_at,
        movementCountOnDate: item.$extras.movementCountOnDate,
        movement_count_on_date: item.$extras.movement_count_on_date,
        netChangeOnDate: item.$extras.netChangeOnDate,
        net_change_on_date: item.$extras.net_change_on_date,
        startOfDateGood: item.$extras.startOfDateGood,
        start_of_date_good: item.$extras.start_of_date_good,
        netChangeDamagedOnDate: item.$extras.netChangeDamagedOnDate,
        net_change_damaged_on_date: item.$extras.net_change_damaged_on_date,
        startOfDateDamaged: item.$extras.startOfDateDamaged,
        start_of_date_damaged: item.$extras.start_of_date_damaged,
        netChangeSemiDamagedOnDate: item.$extras.netChangeSemiDamagedOnDate,
        net_change_semi_damaged_on_date: item.$extras.net_change_semi_damaged_on_date,
        startOfDateSemiDamaged: item.$extras.startOfDateSemiDamaged,
        start_of_date_semi_damaged: item.$extras.start_of_date_semi_damaged,
      })),
    }

    if (summary) {
      response.summary = summary
    }

    return response
  }

  async getGlobalStockAtDate(
    request: InventoryIndexRequest,
    allowedWarehouseIds: string[] | null,
    includeSummary: boolean = false
  ) {
    logger.info(`Retrieving global stock at date ${request.date}`)

    if (!request.date) {
      throw Error('Date is required to fetch stock at a specific date')
    }

    const closingDate = DateTime.fromJSDate(request.date).setZone('Asia/Manila').startOf('day')
    const dateString = closingDate.toSQLDate()

    if (!dateString) {
      throw Error('Invalid date')
    }

    const snapshotQuery = InventorySnapshot.query()
      .where('snapshot_date', dateString)
      .where('time', request.time ?? InventoryReportTime.CLOSING)

    if (allowedWarehouseIds && allowedWarehouseIds.length > 0) {
      snapshotQuery.whereIn('warehouse_id', allowedWarehouseIds)
    }

    const snapshots = await snapshotQuery
    if (snapshots.length === 0) {
      const emptyResponse: any = {
        data: [],
        meta: {
          total: 0,
          perPage: request.pageSize,
          currentPage: request.page,
          lastPage: 1,
          firstPage: 1,
        },
        snapshot: null,
      }
      if (includeSummary) {
        emptyResponse.summary = {
          inStock: 0,
          inactive: 0,
          critical: 0,
          lowStock: 0,
          outOfStock: 0,
          backorder: 0,
          slowMoving: 0,
          needsFulfillment: 0,
        }
      }
      return emptyResponse
    }

    const snapshotIds = snapshots.map((s) => s.id)

    const itemsQuery = InventorySnapshotItem.query()
      .whereIn('snapshot_id', snapshotIds)
      .preload('variation', (variationQuery) => {
        variationQuery
          .select('id', 'name', 'sku', 'productId', 'buyingPrice')
          .preload('product', (productQuery) => {
            productQuery
              .select('id', 'name', 'type', 'categoryId', 'subCategoryId')
              .preload('category')
          })
      })

    const snapshotItems = await itemsQuery

    const aggregatedMap = new Map<number, InventorySnapshotItem>()

    for (const item of snapshotItems) {
      const existing = aggregatedMap.get(item.variationId)
      if (!existing) {
        const seed = new InventorySnapshotItem()
        seed.id = item.id
        seed.snapshotId = item.snapshotId
        seed.variationId = item.variationId
        seed.isActive = item.isActive
        seed.variation = item.variation

        seed.criticalLevel = 0
        seed.lowStockLevel = 0
        seed.reserved = 0
        seed.good = 0
        seed.semiDamaged = 0
        seed.damaged = 0

        aggregatedMap.set(item.variationId, seed)
      }

      const current = aggregatedMap.get(item.variationId)!
      current.isActive = current.isActive || item.isActive
      current.criticalLevel += item.criticalLevel || 0
      current.lowStockLevel += item.lowStockLevel || 0
      current.reserved += item.reserved || 0
      current.good += item.good || 0
      current.semiDamaged += item.semiDamaged || 0
      current.damaged += item.damaged || 0
    }

    let aggregated = Array.from(aggregatedMap.values())

    if (request.query) {
      const q = request.query.toLowerCase()
      aggregated = aggregated.filter((item) => {
        const variationName = item.variation?.name?.toLowerCase() ?? ''
        const sku = item.variation?.sku?.toLowerCase() ?? ''
        const productName = item.variation?.product?.name?.toLowerCase() ?? ''
        return variationName.includes(q) || sku.includes(q) || productName.includes(q)
      })
    }

    if (request.category) {
      aggregated = aggregated.filter(
        (item) => item.variation?.product?.categoryId === request.category
      )
    }

    if (request.subCategory) {
      aggregated = aggregated.filter(
        (item) => item.variation?.product?.subCategoryId === request.subCategory
      )
    }

    if (request.type) {
      aggregated = aggregated.filter((item) => item.variation?.product?.type === request.type)
    }

    const dayStart = closingDate.startOf('day').toJSDate()
    const dayEnd = closingDate.endOf('day').toJSDate()

    const movementQuery = StockMovement.query()
      .select('variation_id')
      .max('created_at as last_movement_at')
      .count('* as movement_count_on_date')
      .select(
        db.raw(
          "COALESCE(SUM(CASE WHEN supply = 'good' THEN quantity ELSE 0 END), 0) as net_change_good"
        ),
        db.raw(
          "COALESCE(SUM(CASE WHEN supply = 'damaged' THEN quantity ELSE 0 END), 0) as net_change_damaged"
        ),
        db.raw(
          "COALESCE(SUM(CASE WHEN supply = 'semi damaged' THEN quantity ELSE 0 END), 0) as net_change_semi_damaged"
        )
      )
      .where('created_at', '>=', dayStart)
      .where('created_at', '<=', dayEnd)
      .groupBy('variation_id')

    if (allowedWarehouseIds && allowedWarehouseIds.length > 0) {
      movementQuery.whereIn('warehouse_id', allowedWarehouseIds)
    }

    const movements = await movementQuery
    const movementMap = new Map<
      number,
      {
        lastMovementAt: Date | string
        count: number
        netChangeGood: number
        netChangeDamaged: number
        netChangeSemiDamaged: number
      }
    >()
    for (const m of movements) {
      movementMap.set(m.variationId, {
        lastMovementAt: m.$extras.last_movement_at,
        count: Number(m.$extras.movement_count_on_date || 0),
        netChangeGood: Number(m.$extras.net_change_good || 0),
        netChangeDamaged: Number(m.$extras.net_change_damaged || 0),
        netChangeSemiDamaged: Number(m.$extras.net_change_semi_damaged || 0),
      })
    }

    for (const item of aggregated) {
      const movement = movementMap.get(item.variationId)
      const netGood = movement?.netChangeGood ?? 0
      const netDamaged = movement?.netChangeDamaged ?? 0
      const netSemi = movement?.netChangeSemiDamaged ?? 0

      item.$extras.netChangeOnDate = netGood
      item.$extras.net_change_on_date = netGood
      item.$extras.startOfDateGood = item.good - netGood
      item.$extras.start_of_date_good = item.good - netGood

      item.$extras.netChangeDamagedOnDate = netDamaged
      item.$extras.net_change_damaged_on_date = netDamaged
      item.$extras.startOfDateDamaged = item.damaged - netDamaged
      item.$extras.start_of_date_damaged = item.damaged - netDamaged

      item.$extras.netChangeSemiDamagedOnDate = netSemi
      item.$extras.net_change_semi_damaged_on_date = netSemi
      item.$extras.startOfDateSemiDamaged = item.semiDamaged - netSemi
      item.$extras.start_of_date_semi_damaged = item.semiDamaged - netSemi

      if (movement) {
        item.$extras.hasMovementOnDate = true
        item.$extras.has_movement_on_date = true
        item.$extras.lastMovementOnDateAt = movement.lastMovementAt
        item.$extras.last_movement_on_date_at = movement.lastMovementAt
        item.$extras.movementCountOnDate = movement.count
        item.$extras.movement_count_on_date = movement.count
      } else {
        item.$extras.hasMovementOnDate = false
        item.$extras.has_movement_on_date = false
        item.$extras.lastMovementOnDateAt = null
        item.$extras.last_movement_on_date_at = null
        item.$extras.movementCountOnDate = 0
        item.$extras.movement_count_on_date = 0
      }
    }

    if (request.hasMovement) {
      aggregated = aggregated.filter((item) => Boolean(item.$extras.hasMovementOnDate))
    }

    const summary = {
      inStock: 0,
      inactive: 0,
      critical: 0,
      lowStock: 0,
      backorder: 0,
      needsFulfillment: 0,
      outOfStock: 0,
      slowMoving: 0,
    }

    for (const item of aggregated) {
      const status = this.computeSnapshotItemStatus(item)
      switch (status) {
        case InventoryStatus.IN_STOCK:
          summary.inStock++
          break
        case InventoryStatus.LOW_STOCK:
          summary.lowStock++
          break
        case InventoryStatus.CRITICAL:
          summary.critical++
          break
        case InventoryStatus.OUT_OF_STOCK:
          summary.outOfStock++
          break
        case InventoryStatus.BACKORDER:
          summary.backorder++
          summary.needsFulfillment++
          break
        case InventoryStatus.SLOW_MOVING:
          summary.slowMoving++
          break
        case InventoryStatus.UNAVAILABLE:
          summary.inactive++
          break
      }
    }

    if (request.status && request.status.length > 0) {
      aggregated = aggregated.filter((item) => {
        const itemStatus = this.computeSnapshotItemStatus(item)
        return request.status!.includes(itemStatus)
      })
    }

    aggregated.sort((a, b) => {
      const aMovement = movementMap.get(a.variationId)
      const bMovement = movementMap.get(b.variationId)

      if (Boolean(aMovement) !== Boolean(bMovement)) {
        return aMovement ? -1 : 1
      }

      if (aMovement && bMovement) {
        const timeA = new Date(aMovement.lastMovementAt).getTime()
        const timeB = new Date(bMovement.lastMovementAt).getTime()
        if (timeB !== timeA) {
          return timeB - timeA
        }
      }

      const statusOrder: Record<InventoryStatus, number> = {
        [InventoryStatus.BACKORDER]: 1,
        [InventoryStatus.OUT_OF_STOCK]: 2,
        [InventoryStatus.CRITICAL]: 3,
        [InventoryStatus.LOW_STOCK]: 4,
        [InventoryStatus.IN_STOCK]: 5,
        [InventoryStatus.SLOW_MOVING]: 6,
        [InventoryStatus.UNAVAILABLE]: 7,
      }

      const aStatus = this.computeSnapshotItemStatus(a)
      const bStatus = this.computeSnapshotItemStatus(b)

      return (statusOrder[aStatus] ?? 99) - (statusOrder[bStatus] ?? 99)
    })

    const total = aggregated.length
    const page = request.page || 1
    const pageSize = request.pageSize || 10
    const startIndex = (page - 1) * pageSize
    const paginatedItems = aggregated.slice(startIndex, startIndex + pageSize)
    const lastPage = Math.ceil(total / pageSize) || 1

    const response: any = {
      data: paginatedItems.map((item) => ({
        ...item.toJSON(),
        hasMovementOnDate: item.$extras.hasMovementOnDate,
        has_movement_on_date: item.$extras.has_movement_on_date,
        lastMovementOnDateAt: item.$extras.lastMovementOnDateAt,
        last_movement_on_date_at: item.$extras.last_movement_on_date_at,
        movementCountOnDate: item.$extras.movementCountOnDate,
        movement_count_on_date: item.$extras.movement_count_on_date,
        netChangeOnDate: item.$extras.netChangeOnDate,
        net_change_on_date: item.$extras.net_change_on_date,
        startOfDateGood: item.$extras.startOfDateGood,
        start_of_date_good: item.$extras.start_of_date_good,
        netChangeDamagedOnDate: item.$extras.netChangeDamagedOnDate,
        net_change_damaged_on_date: item.$extras.net_change_damaged_on_date,
        startOfDateDamaged: item.$extras.startOfDateDamaged,
        start_of_date_damaged: item.$extras.start_of_date_damaged,
        netChangeSemiDamagedOnDate: item.$extras.netChangeSemiDamagedOnDate,
        net_change_semi_damaged_on_date: item.$extras.net_change_semi_damaged_on_date,
        startOfDateSemiDamaged: item.$extras.startOfDateSemiDamaged,
        start_of_date_semi_damaged: item.$extras.start_of_date_semi_damaged,
      })),
      meta: {
        total,
        perPage: pageSize,
        currentPage: page,
        lastPage,
        firstPage: 1,
      },
      snapshot: {
        id: 'global',
        warehouseId: 'all',
      },
    }

    if (includeSummary) {
      response.summary = summary
    }

    return response
  }

  private computeSnapshotItemStatus(item: InventorySnapshotItem): InventoryStatus {
    if (!item.isActive) {
      return InventoryStatus.UNAVAILABLE
    }

    const available = item.good + item.semiDamaged + item.damaged - item.reserved

    if (available < 0) {
      return InventoryStatus.BACKORDER
    }

    if (item.variation?.product?.type === ProductType.SLOW) {
      return InventoryStatus.SLOW_MOVING
    }

    if (available === 0) {
      return InventoryStatus.OUT_OF_STOCK
    }

    if (available <= item.criticalLevel) {
      return InventoryStatus.CRITICAL
    }

    if (available <= item.lowStockLevel) {
      return InventoryStatus.LOW_STOCK
    }

    return InventoryStatus.IN_STOCK
  }

  private applyStatusFilter(query: any, status: InventoryStatus) {
    const availableExpr =
      '(inventory_snapshot_items.good + inventory_snapshot_items.semi_damaged + inventory_snapshot_items.damaged - inventory_snapshot_items.reserved)'

    switch (status) {
      case InventoryStatus.BACKORDER:
        query.where('inventory_snapshot_items.is_active', true).whereRaw(`${availableExpr} < 0`)
        break
      case InventoryStatus.SLOW_MOVING:
        query
          .where('inventory_snapshot_items.is_active', true)
          .whereRaw(`${availableExpr} >= 0`)
          .whereHas('variation', (vq: any) => {
            vq.whereHas('product', (pq: any) => {
              pq.where('type', ProductType.SLOW)
            })
          })
        break
      case InventoryStatus.OUT_OF_STOCK:
        query
          .where('inventory_snapshot_items.is_active', true)
          .whereRaw(`${availableExpr} = 0`)
          .whereHas('variation', (vq: any) => {
            vq.whereHas('product', (pq: any) => {
              pq.where((p: any) => p.where('type', '!=', ProductType.SLOW).orWhereNull('type'))
            })
          })
        break
      case InventoryStatus.CRITICAL:
        query
          .where('inventory_snapshot_items.is_active', true)
          .whereRaw(`${availableExpr} > 0`)
          .whereRaw(`${availableExpr} <= inventory_snapshot_items.critical_level`)
          .whereHas('variation', (vq: any) => {
            vq.whereHas('product', (pq: any) => {
              pq.where((p: any) => p.where('type', '!=', ProductType.SLOW).orWhereNull('type'))
            })
          })
        break
      case InventoryStatus.LOW_STOCK:
        query
          .where('inventory_snapshot_items.is_active', true)
          .whereRaw(`${availableExpr} > inventory_snapshot_items.critical_level`)
          .whereRaw(`${availableExpr} <= inventory_snapshot_items.low_stock_level`)
          .whereHas('variation', (vq: any) => {
            vq.whereHas('product', (pq: any) => {
              pq.where((p: any) => p.where('type', '!=', ProductType.SLOW).orWhereNull('type'))
            })
          })
        break
      case InventoryStatus.IN_STOCK:
        query
          .where('inventory_snapshot_items.is_active', true)
          .whereRaw(`${availableExpr} > inventory_snapshot_items.low_stock_level`)
          .whereHas('variation', (vq: any) => {
            vq.whereHas('product', (pq: any) => {
              pq.where((p: any) => p.where('type', '!=', ProductType.SLOW).orWhereNull('type'))
            })
          })
        break
      case InventoryStatus.UNAVAILABLE:
        query.where('inventory_snapshot_items.is_active', false)
        break
    }
  }

  async getAvailableSnapshotDates(
    warehouseId: string | null = null,
    allowedWarehouseIds: string[] | null = null
  ): Promise<{ dates: string[]; minDate: string | null; maxDate: string | null }> {
    const query = db
      .from('inventory_snapshots')
      .where('time', InventoryReportTime.CLOSING)
      .select(db.raw("to_char(snapshot_date, 'YYYY-MM-DD') as snapshot_date"))
      .distinct()
      .orderBy('snapshot_date', 'asc')

    if (warehouseId && warehouseId !== 'all') {
      query.where('warehouse_id', warehouseId)
    } else if (allowedWarehouseIds && allowedWarehouseIds.length > 0) {
      query.whereIn('warehouse_id', allowedWarehouseIds)
    }

    const rows = await query
    const dates: string[] = rows.map((r: any) => String(r.snapshot_date)).filter(Boolean)

    return {
      dates,
      minDate: dates.length > 0 ? dates[0] : null,
      maxDate: dates.length > 0 ? dates[dates.length - 1] : null,
    }
  }

  async getCategorySummaryForSnapshot(
    warehouseId: string,
    request: InventoryIndexRequest
  ): Promise<CategorySummaryItem[]> {
    if (!request.date) {
      throw Error('Date is required to fetch stock at a specific date')
    }

    const closingDate = DateTime.fromJSDate(request.date).setZone('Asia/Manila').startOf('day')
    const dateString = closingDate.toSQLDate()

    if (!dateString) {
      throw Error('Invalid date')
    }

    const snapshot = await InventorySnapshot.query()
      .where('warehouse_id', warehouseId)
      .where('snapshot_date', dateString)
      .where('time', request.time ?? InventoryReportTime.CLOSING)
      .orderBy('time', 'desc')
      .first()

    if (!snapshot) {
      return []
    }

    const dayStart = closingDate.startOf('day').toJSDate()
    const dayEnd = closingDate.endOf('day').toJSDate()

    const items = await InventorySnapshotItem.query()
      .where('snapshot_id', snapshot.id)
      .preload('variation', (variationQuery) => {
        variationQuery
          .select('id', 'name', 'sku', 'productId', 'buyingPrice')
          .preload('product', (productQuery) => {
            productQuery
              .select('id', 'name', 'type', 'categoryId', 'subCategoryId')
              .preload('category')
          })
      })

    let filteredItems = items

    if (request.query) {
      const q = request.query.toLowerCase()
      filteredItems = filteredItems.filter((item) => {
        const variationName = item.variation?.name?.toLowerCase() ?? ''
        const sku = item.variation?.sku?.toLowerCase() ?? ''
        const productName = item.variation?.product?.name?.toLowerCase() ?? ''
        return variationName.includes(q) || sku.includes(q) || productName.includes(q)
      })
    }

    if (request.category) {
      filteredItems = filteredItems.filter(
        (item) => item.variation?.product?.categoryId === request.category
      )
    }

    if (request.subCategory) {
      filteredItems = filteredItems.filter(
        (item) => item.variation?.product?.subCategoryId === request.subCategory
      )
    }

    if (request.type) {
      filteredItems = filteredItems.filter((item) => item.variation?.product?.type === request.type)
    }

    if (request.hasMovement) {
      const movementQuery = StockMovement.query()
        .select('variation_id')
        .where('warehouse_id', warehouseId)
        .where('created_at', '>=', dayStart)
        .where('created_at', '<=', dayEnd)
        .groupBy('variation_id')

      const movementsOnDate = await movementQuery
      const movedVariationIds = new Set(movementsOnDate.map((m) => m.variationId))
      filteredItems = filteredItems.filter((item) => movedVariationIds.has(item.variationId))
    }

    const summaryMap = new Map<string, CategorySummaryItem>()

    for (const item of filteredItems) {
      const product = item.variation?.product
      const category = product?.category
      const catId = category?.id ?? product?.categoryId ?? null
      const catKey = catId !== null ? String(catId) : '__uncategorized__'
      const catName = category?.name ?? 'Uncategorized'

      if (!summaryMap.has(catKey)) {
        summaryMap.set(catKey, {
          categoryId: catId,
          categoryName: catName,
          skuCount: 0,
          totalGood: 0,
          totalDamaged: 0,
          totalSemiDamaged: 0,
          totalUnits: 0,
          inStock: 0,
          lowStock: 0,
          critical: 0,
          outOfStock: 0,
          backorder: 0,
          slowMoving: 0,
          inactive: 0,
        })
      }

      const entry = summaryMap.get(catKey)!
      entry.skuCount += 1
      entry.totalGood += item.good
      entry.totalDamaged += item.damaged
      entry.totalSemiDamaged += item.semiDamaged
      entry.totalUnits += item.good + item.damaged + item.semiDamaged

      const status = this.computeSnapshotItemStatus(item)
      switch (status) {
        case InventoryStatus.IN_STOCK:
          entry.inStock += 1
          break
        case InventoryStatus.LOW_STOCK:
          entry.lowStock += 1
          break
        case InventoryStatus.CRITICAL:
          entry.critical += 1
          break
        case InventoryStatus.OUT_OF_STOCK:
          entry.outOfStock += 1
          break
        case InventoryStatus.BACKORDER:
          entry.backorder += 1
          break
        case InventoryStatus.SLOW_MOVING:
          entry.slowMoving += 1
          break
        case InventoryStatus.UNAVAILABLE:
          entry.inactive += 1
          break
      }
    }

    return Array.from(summaryMap.values()).sort((a, b) => {
      if (a.categoryId === null) return 1
      if (b.categoryId === null) return -1
      return a.categoryName.localeCompare(b.categoryName)
    })
  }

  async getCategorySummaryGlobal(
    request: InventoryIndexRequest,
    allowedWarehouseIds: string[] | null
  ): Promise<CategorySummaryItem[]> {
    if (!request.date) {
      throw Error('Date is required to fetch stock at a specific date')
    }

    const closingDate = DateTime.fromJSDate(request.date).setZone('Asia/Manila').startOf('day')
    const dateString = closingDate.toSQLDate()

    if (!dateString) {
      throw Error('Invalid date')
    }

    const snapshotQuery = InventorySnapshot.query()
      .where('snapshot_date', dateString)
      .where('time', request.time ?? InventoryReportTime.CLOSING)

    if (allowedWarehouseIds && allowedWarehouseIds.length > 0) {
      snapshotQuery.whereIn('warehouse_id', allowedWarehouseIds)
    }

    const snapshots = await snapshotQuery
    if (snapshots.length === 0) {
      return []
    }

    const snapshotIds = snapshots.map((s) => s.id)

    const itemsQuery = InventorySnapshotItem.query()
      .whereIn('snapshot_id', snapshotIds)
      .preload('variation', (variationQuery) => {
        variationQuery
          .select('id', 'name', 'sku', 'productId', 'buyingPrice')
          .preload('product', (productQuery) => {
            productQuery
              .select('id', 'name', 'type', 'categoryId', 'subCategoryId')
              .preload('category')
          })
      })

    const snapshotItems = await itemsQuery

    const aggregatedMap = new Map<number, InventorySnapshotItem>()

    for (const item of snapshotItems) {
      const existing = aggregatedMap.get(item.variationId)
      if (!existing) {
        const seed = new InventorySnapshotItem()
        seed.id = item.id
        seed.snapshotId = item.snapshotId
        seed.variationId = item.variationId
        seed.isActive = item.isActive
        seed.variation = item.variation

        seed.criticalLevel = 0
        seed.lowStockLevel = 0
        seed.reserved = 0
        seed.good = 0
        seed.semiDamaged = 0
        seed.damaged = 0

        aggregatedMap.set(item.variationId, seed)
      }

      const current = aggregatedMap.get(item.variationId)!
      current.isActive = current.isActive || item.isActive
      current.criticalLevel += item.criticalLevel || 0
      current.lowStockLevel += item.lowStockLevel || 0
      current.reserved += item.reserved || 0
      current.good += item.good || 0
      current.semiDamaged += item.semiDamaged || 0
      current.damaged += item.damaged || 0
    }

    let aggregated = Array.from(aggregatedMap.values())

    if (request.query) {
      const q = request.query.toLowerCase()
      aggregated = aggregated.filter((item) => {
        const variationName = item.variation?.name?.toLowerCase() ?? ''
        const sku = item.variation?.sku?.toLowerCase() ?? ''
        const productName = item.variation?.product?.name?.toLowerCase() ?? ''
        return variationName.includes(q) || sku.includes(q) || productName.includes(q)
      })
    }

    if (request.category) {
      aggregated = aggregated.filter(
        (item) => item.variation?.product?.categoryId === request.category
      )
    }

    if (request.subCategory) {
      aggregated = aggregated.filter(
        (item) => item.variation?.product?.subCategoryId === request.subCategory
      )
    }

    if (request.type) {
      aggregated = aggregated.filter((item) => item.variation?.product?.type === request.type)
    }

    if (request.hasMovement) {
      const dayStart = closingDate.startOf('day').toJSDate()
      const dayEnd = closingDate.endOf('day').toJSDate()

      const movementQuery = StockMovement.query()
        .select('variation_id')
        .where('created_at', '>=', dayStart)
        .where('created_at', '<=', dayEnd)
        .groupBy('variation_id')

      if (allowedWarehouseIds && allowedWarehouseIds.length > 0) {
        movementQuery.whereIn('warehouse_id', allowedWarehouseIds)
      }

      const movementsOnDate = await movementQuery
      const movedVariationIds = new Set(movementsOnDate.map((m) => m.variationId))
      aggregated = aggregated.filter((item) => movedVariationIds.has(item.variationId))
    }

    const summaryMap = new Map<string, CategorySummaryItem>()

    for (const item of aggregated) {
      const product = item.variation?.product
      const category = product?.category
      const catId = category?.id ?? product?.categoryId ?? null
      const catKey = catId !== null ? String(catId) : '__uncategorized__'
      const catName = category?.name ?? 'Uncategorized'

      if (!summaryMap.has(catKey)) {
        summaryMap.set(catKey, {
          categoryId: catId,
          categoryName: catName,
          skuCount: 0,
          totalGood: 0,
          totalDamaged: 0,
          totalSemiDamaged: 0,
          totalUnits: 0,
          inStock: 0,
          lowStock: 0,
          critical: 0,
          outOfStock: 0,
          backorder: 0,
          slowMoving: 0,
          inactive: 0,
        })
      }

      const entry = summaryMap.get(catKey)!
      entry.skuCount += 1
      entry.totalGood += item.good
      entry.totalDamaged += item.damaged
      entry.totalSemiDamaged += item.semiDamaged
      entry.totalUnits += item.good + item.damaged + item.semiDamaged

      const status = this.computeSnapshotItemStatus(item)
      switch (status) {
        case InventoryStatus.IN_STOCK:
          entry.inStock += 1
          break
        case InventoryStatus.LOW_STOCK:
          entry.lowStock += 1
          break
        case InventoryStatus.CRITICAL:
          entry.critical += 1
          break
        case InventoryStatus.OUT_OF_STOCK:
          entry.outOfStock += 1
          break
        case InventoryStatus.BACKORDER:
          entry.backorder += 1
          break
        case InventoryStatus.SLOW_MOVING:
          entry.slowMoving += 1
          break
        case InventoryStatus.UNAVAILABLE:
          entry.inactive += 1
          break
      }
    }

    return Array.from(summaryMap.values()).sort((a, b) => {
      if (a.categoryId === null) return 1
      if (b.categoryId === null) return -1
      return a.categoryName.localeCompare(b.categoryName)
    })
  }
}
