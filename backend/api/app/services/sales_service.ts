import { DateTime } from 'luxon'
import { WarehouseScope, CustomerOrderStatus } from '@pentacore/models'
import type User from '#models/user'
import { type SalesIndexRequest, type SalesPredictionsRequest } from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import db from '@adonisjs/lucid/services/db'
import env from '#start/env'
import PipelineRun from '#models/pipeline_run'

export class SalesService {
  private readonly excludedStatuses = [
    CustomerOrderStatus.CANCELLED,
    CustomerOrderStatus.RETURNED,
    CustomerOrderStatus.FOR_RETURN,
    CustomerOrderStatus.FAILED_TRANSIT,
  ]

  async getSales(request: SalesIndexRequest, user: User) {
    try {
      const fromDate = request.fromDate ?? DateTime.now().minus({ days: 30 }).toJSDate()
      const toDate = request.toDate ?? DateTime.now().toJSDate()

      const allowedWarehouses = user.warehouseAccess ?? null
      const isRestricted = user.warehouseScope === WarehouseScope.SPECIFIC

      logger.info(
        'SalesService.getSales: Fetching data from %s to %s for user %s (Restricted: %s)',
        fromDate.toISOString(),
        toDate.toISOString(),
        user.id,
        isRestricted
      )

      let activeWarehouseIds: string[] | null = null
      if (request.warehouseId) {
        if (isRestricted && allowedWarehouses) {
          if (allowedWarehouses.includes(request.warehouseId)) {
            activeWarehouseIds = [request.warehouseId]
          } else {
            activeWarehouseIds = allowedWarehouses
          }
        } else {
          activeWarehouseIds = [request.warehouseId]
        }
      } else {
        activeWarehouseIds = isRestricted ? allowedWarehouses : null
      }

      const [summary, timeSeries, productPerformance, stockoutRisk] = await Promise.all([
        this.getSalesSummary(fromDate, toDate, activeWarehouseIds),
        this.getSalesTimeSeries(fromDate, toDate, activeWarehouseIds, request.groupBy),
        this.getProductPerformance(fromDate, toDate, activeWarehouseIds, request.limit),
        this.getStockoutRisk(activeWarehouseIds),
      ])

      return {
        summary: {
          fromDate: fromDate.toISOString(),
          toDate: toDate.toISOString(),
          ...summary,
        },
        timeSeries,
        productPerformance,
        stockoutRisk,
      }
    } catch (error) {
      logger.error({ err: error }, 'SalesService.getSales: Failed to fetch dashboard data')
      throw error
    }
  }

  private async getSalesSummary(
    fromDate: Date,
    toDate: Date,
    allowedWarehouseIds: string[] | null
  ) {
    try {
      const query = db
        .from('customer_orders as co')
        .whereBetween('co.created_at', [fromDate, toDate])

      if (allowedWarehouseIds) {
        query.whereIn('co.warehouse_id', allowedWarehouseIds)
      }

      const result = await query
        .whereNotIn('co.id', (subquery) => {
          subquery
            .from('order_status_histories as osh')
            .select('osh.order_id')
            .whereIn('osh.status', this.excludedStatuses)
            .whereRaw(
              'osh.created_at = (SELECT MAX(osh2.created_at) FROM order_status_histories osh2 WHERE osh2.order_id = osh.order_id)'
            )
        })
        .select(
          db.raw('SUM(co.total_amount) as total_sales'),
          db.raw('SUM(COALESCE(co.shipping_amount, 0)) as total_shipping'),
          db.raw('COUNT(*) as order_count')
        )
        .first()

      const customerCountResult = await db
        .from('users')
        .where('user_type', 'customer')
        .count('* as count')
        .first()

      const totalSales = Number.parseFloat(result?.total_sales ?? '0')
      const totalShipping = Number.parseFloat(result?.total_shipping ?? '0')
      const orderCount = Number.parseInt(result?.order_count ?? '0', 10)
      const totalCustomers = Number.parseInt(customerCountResult?.count ?? '0', 10)

      const averageOrderValue = orderCount > 0 ? totalSales / orderCount : 0
      const conversionRate = totalCustomers > 0 ? (orderCount / totalCustomers) * 100 : 0

      return {
        totalSales,
        totalShipping,
        orderCount,
        averageOrderValue,
        conversionRate,
      }
    } catch (error) {
      logger.error({ err: error }, 'SalesService.getSalesSummary: Error')
      throw error
    }
  }

  private async getSalesTimeSeries(
    fromDate: Date,
    toDate: Date,
    allowedWarehouseIds: string[] | null,
    groupBy: 'day' | 'week' | 'month' = 'day'
  ) {
    try {
      const dateFormat =
        groupBy === 'day' ? 'YYYY-MM-DD' : groupBy === 'week' ? 'IYYY-IW' : 'YYYY-MM'
      const dateExpr = `TO_CHAR(co.created_at, '${dateFormat}')`

      const query = db
        .from('customer_orders as co')
        .select(db.raw(`${dateExpr} as date`))
        .select(db.raw('SUM(co.total_amount) as revenue'))
        .whereBetween('co.created_at', [fromDate, toDate])

      if (allowedWarehouseIds) {
        query.whereIn('co.warehouse_id', allowedWarehouseIds)
      }

      const results = await query
        .whereNotIn('co.id', (subquery) => {
          subquery
            .from('order_status_histories as osh')
            .select('osh.order_id')
            .whereIn('osh.status', this.excludedStatuses)
            .whereRaw(
              'osh.created_at = (SELECT MAX(osh2.created_at) FROM order_status_histories osh2 WHERE osh2.order_id = osh.order_id)'
            )
        })
        .groupByRaw(dateExpr)
        .orderByRaw(`${dateExpr} asc`)

      return results.map((r) => ({
        date: r.date,
        revenue: Number.parseFloat(r.revenue ?? '0'),
      }))
    } catch (error) {
      logger.error({ err: error }, 'SalesService.getSalesTimeSeries: Error')
      throw error
    }
  }

  private async getProductPerformance(
    fromDate: Date,
    toDate: Date,
    allowedWarehouseIds: string[] | null,
    limit: number = 20
  ) {
    try {
      let warehouseFilter = ''
      if (allowedWarehouseIds && allowedWarehouseIds.length > 0) {
        const idsList = allowedWarehouseIds.map((id) => `'${id}'`).join(', ')
        warehouseFilter = `AND co2.warehouse_id IN (${idsList})`
      }

      const query = db
        .from('customer_order_items as coi')
        .join('customer_orders as co', 'co.id', 'coi.order_id')
        .join('variations as v', 'v.id', 'coi.variation_id')
        .select('v.sku', 'v.name as product_name', 'v.price', 'v.buying_price')
        .select(db.raw('SUM(coi.quantity) as quantity_sold'))
        .select(db.raw('SUM(coi.total_amount) as revenue'))
        .select(
          this.buildLast4WeeksAvgDemandSubquery('v.id', warehouseFilter).wrap(
            '(',
            ') as last_4_weeks_avg_demand'
          )
        )
        .select(
          this.buildForecastedDemandSubquery(
            'v.sku',
            warehouseFilter ? warehouseFilter.replace(/co2\.warehouse_id/g, 'mp.store_id') : ''
          ).wrap('(', ') as forecasted_demand')
        )
        .select(
          db.raw(`
            COALESCE(
              (
                SELECT SUM(coi3.quantity)
                FROM customer_order_items as coi3
                JOIN customer_orders as co3 ON co3.id = coi3.order_id
                WHERE coi3.variation_id = v.id
                  AND co3.created_at >= DATE_TRUNC('week', NOW() - INTERVAL '1 week')
                  AND co3.created_at < DATE_TRUNC('week', NOW())
                  ${warehouseFilter ? warehouseFilter.replace(/co2\.warehouse_id/g, 'co3.warehouse_id') : ''}
                  AND co3.id NOT IN (
                    SELECT DISTINCT osh.order_id 
                    FROM order_status_histories as osh 
                    WHERE osh.status IN ('cancelled', 'refunded')
                  )
              ),
              0
            ) as last_week_actual
          `)
        )
        .select(
          db.raw(`
            COALESCE(
              (
                SELECT SUM(mp2.predicted_demand)
                FROM model_predictions as mp2
                WHERE mp2.sku_id = v.sku
                  AND mp2.week_start = DATE_TRUNC('week', NOW() - INTERVAL '1 week')
                  ${warehouseFilter ? warehouseFilter.replace(/co2\.warehouse_id/g, 'mp2.store_id') : ''}
              ),
              0
            ) as last_week_predicted
          `)
        )
        .whereBetween('co.created_at', [fromDate, toDate])

      if (allowedWarehouseIds) {
        query.whereIn('co.warehouse_id', allowedWarehouseIds)
      }

      const results = await query
        .whereNotIn('co.id', (subquery) => {
          subquery
            .from('order_status_histories as osh')
            .select('osh.order_id')
            .whereIn('osh.status', this.excludedStatuses)
            .whereRaw(
              'osh.created_at = (SELECT MAX(osh2.created_at) FROM order_status_histories osh2 WHERE osh2.order_id = osh.order_id)'
            )
        })
        .groupBy('v.id', 'v.sku', 'v.name', 'v.price', 'v.buying_price')
        .orderBy('revenue', 'desc')
        .limit(limit)

      return results.map((r, index) => {
        const price = Number.parseFloat(r.price ?? '0')
        const buyingPrice = r.buying_price ? Number.parseFloat(r.buying_price) : 0
        const revenue = Number.parseFloat(r.revenue ?? '0')
        const quantitySold = Number.parseInt(r.quantity_sold ?? '0', 10)

        const cmRatio = price > 0 ? (((price - buyingPrice) / price) * 100).toFixed(2) + '%' : '0%'
        const grossProfit = revenue - buyingPrice * quantitySold
        const gmroi =
          buyingPrice * quantitySold > 0 ? grossProfit / (buyingPrice * quantitySold) : 0

        const lastWeekActual = Number.parseFloat(r.last_week_actual ?? '0')
        const lastWeekPredicted = Number.parseFloat(r.last_week_predicted ?? '0')

        return {
          rank: index + 1,
          sku: r.sku,
          productName: r.product_name,
          cmRatio,
          gmroi: Number.parseFloat(gmroi.toFixed(2)),
          revenue,
          quantitySold,
          last4WeeksAvgDemand: Number.parseFloat(r.last_4_weeks_avg_demand ?? '0'),
          forecastedDemand: Number.parseFloat(r.forecasted_demand ?? '0'),
          lastWeekActual,
          lastWeekPredicted,
          variance: lastWeekActual - lastWeekPredicted,
        }
      })
    } catch (error) {
      logger.error({ err: error }, 'SalesService.getProductPerformance: Error')
      throw error
    }
  }

  private buildLast4WeeksAvgDemandSubquery(variationIdExpr: string, warehouseFilter: string) {
    return db.raw(`
      COALESCE(
        (
          SELECT SUM(coi2.quantity) / 4.0
          FROM customer_order_items as coi2
          JOIN customer_orders as co2 ON co2.id = coi2.order_id
          WHERE coi2.variation_id = ${variationIdExpr}
            AND co2.created_at >= DATE_TRUNC('week', NOW() - INTERVAL '4 weeks')
            AND co2.created_at < DATE_TRUNC('week', NOW())
            ${warehouseFilter}
            AND co2.id NOT IN (
              SELECT DISTINCT osh.order_id
              FROM order_status_histories as osh
              WHERE osh.status IN ('cancelled', 'refunded')
            )
        ),
        0
      )
    `)
  }

  private buildForecastedDemandSubquery(skuExpr: string, warehouseFilter: string) {
    return db.raw(`
      COALESCE(
        (
          SELECT SUM(mp.predicted_demand) / 4.0
          FROM model_predictions as mp
          WHERE mp.sku_id = ${skuExpr}
            AND mp.week_start >= DATE_TRUNC('week', NOW())
            AND mp.week_start <= DATE_TRUNC('week', NOW()) + INTERVAL '3 weeks'
            ${warehouseFilter}
        ),
        0
      )
    `)
  }

  private async getStockoutRisk(allowedWarehouseIds: string[] | null) {
    try {
      const thirtyDaysAgo = DateTime.now().minus({ days: 30 }).toJSDate()

      const velocityQuery = db
        .from('customer_order_items as coi')
        .join('customer_orders as co', 'co.id', 'coi.order_id')
        .select('coi.variation_id')
        .select(db.raw('SUM(coi.quantity) as total_sold'))
        .where('co.created_at', '>=', thirtyDaysAgo)

      if (allowedWarehouseIds) {
        velocityQuery.whereIn('co.warehouse_id', allowedWarehouseIds)
      }

      const velocityResults: { variation_id: number; total_sold: string | null }[] =
        await velocityQuery.groupBy('coi.variation_id')

      const velocities = new Map<number, number>(
        velocityResults.map((v) => [v.variation_id, Number.parseFloat(v.total_sold ?? '0') / 30])
      )

      const stockQuery = db
        .from('warehouse_stocks as ws')
        .join('variations as v', 'v.id', 'ws.variation_id')
        .select('v.id', 'v.name', 'v.sku')
        .select(db.raw('SUM(ws.good) as current_stock'))

      if (allowedWarehouseIds) {
        stockQuery.whereIn('ws.warehouse_id', allowedWarehouseIds)
      }

      const stocks: { id: number; name: string; sku: string; current_stock: string | null }[] =
        await stockQuery.groupBy('v.id', 'v.name', 'v.sku')

      return stocks
        .map((s) => {
          const dailyVelocity = velocities.get(s.id) || 0
          const currentStock = Number.parseInt(s.current_stock ?? '0', 10)
          const daysLeft = dailyVelocity > 0 ? Math.floor(currentStock / dailyVelocity) : 999

          return {
            name: s.name,
            sku: s.sku,
            daysLeft,
          }
        })
        .filter((s: { daysLeft: number }) => s.daysLeft < 15)
        .sort((a, b) => a.daysLeft - b.daysLeft)
        .slice(0, 5)
    } catch (error) {
      logger.error({ err: error }, 'SalesService.getStockoutRisk: Error')
      throw error
    }
  }

  async getForecast(features: any[]) {
    try {
      const modelApiUrl = env.get('MODEL_API_URL', 'http://localhost:8000')

      const response = await fetch(`${modelApiUrl}/predict`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ features }),
      })

      if (!response.ok) {
        throw new Error(`Model API responded with status: ${response.status}`)
      }

      const data = (await response.json()) as { predictions: number[][] }
      return data.predictions
    } catch (error) {
      logger.error({ err: error }, 'SalesService.getForecast: Error calling model API')
      throw error
    }
  }

  async getPredictions(request: SalesPredictionsRequest, user: User) {
    try {
      const allowedWarehouses = user.warehouseAccess ?? null
      const isRestricted = user.warehouseScope === WarehouseScope.SPECIFIC

      logger.info(
        'SalesService.getPredictions: Fetching predictions. User restricted: %s',
        isRestricted
      )

      const query = db
        .from('model_predictions as mp')
        .leftJoin('variations as v', 'v.sku', 'mp.sku_id')
        .joinRaw('LEFT JOIN warehouses as w ON w.id = mp.store_id::uuid')
        .joinRaw(
          `LEFT JOIN LATERAL (
            SELECT COALESCE(SUM(ws.good), 0) AS total_good
            FROM warehouse_stocks ws
            JOIN variations v2 ON v2.id = ws.variation_id
            WHERE v2.sku = mp.sku_id AND ws.warehouse_id::varchar = mp.store_id
          ) AS stock ON true`
        )
        .select(
          'mp.id',
          'mp.sku_id as skuId',
          'v.name as productName',
          'mp.store_id as storeId',
          'w.name as storeName',
          'mp.week_start as weekStart',
          'mp.predicted_demand as predictedDemand',
          'mp.created_at as createdAt',
          'mp.updated_at as updatedAt',
          db.raw('stock.total_good as "currentStock"')
        )

      if (isRestricted && allowedWarehouses) {
        query.whereIn('mp.store_id', allowedWarehouses)
      }

      if (request.storeId) {
        query.where('mp.store_id', request.storeId)
      }
      if (request.skuId) {
        query.where('mp.sku_id', request.skuId)
      }
      if (request.fromDate) {
        query.where('mp.week_start', '>=', request.fromDate)
      }
      if (request.toDate) {
        query.where('mp.week_start', '<=', request.toDate)
      }

      query.orderBy('mp.week_start', 'asc')
      query.orderBy('mp.sku_id', 'asc')

      const rows = await query
      return rows.map((r: any) => ({
        ...r,
        predictedDemand: Number(r.predictedDemand),
        currentStock:
          r.currentStock !== null && r.currentStock !== undefined ? Number(r.currentStock) : null,
      }))
    } catch (error) {
      logger.error({ err: error }, 'SalesService.getPredictions: Failed to fetch predictions')
      throw error
    }
  }

  async getPredictionsStatus() {
    try {
      const latestRun = await PipelineRun.query().orderBy('id', 'desc').first()

      return {
        latestRun: latestRun ? latestRun.toJSON() : null,
      }
    } catch (error) {
      logger.error({ err: error }, 'SalesService.getPredictionsStatus: Failed to fetch status')
      throw error
    }
  }

  async getHistoricalDemand(skuId: string, storeId?: string) {
    try {
      const query = db
        .from('customer_order_items as coi')
        .join('customer_orders as co', 'co.id', 'coi.order_id')
        .join('variations as v', 'v.id', 'coi.variation_id')
        .joinRaw(
          `INNER JOIN (SELECT order_id, MAX(created_at) as latest_at FROM order_status_histories GROUP BY order_id) as latest_osh ON latest_osh.order_id = co.id`
        )
        .join('order_status_histories as osh', (join) => {
          join.on('osh.order_id', 'co.id').on('osh.created_at', 'latest_osh.latest_at')
        })
        .whereNotIn('osh.status', this.excludedStatuses)
        .where('v.sku', skuId)
        .where('co.created_at', '>=', db.raw(`NOW() - INTERVAL '4 weeks'`))
        .select(
          db.raw(`DATE_TRUNC('week', co.created_at) AS week_start`),
          db.raw(`SUM(coi.quantity) AS actual_demand`)
        )
        .groupByRaw(`DATE_TRUNC('week', co.created_at)`)
        .orderBy('week_start', 'asc')

      if (storeId) {
        query.where('co.warehouse_id', storeId)
      }

      const rows = await query

      const salesMap = new Map<string, number>()
      for (const r of rows as any[]) {
        const key = DateTime.fromJSDate(new Date(r.week_start)).toUTC().startOf('week').toISO()!
        salesMap.set(key, Number(r.actual_demand))
      }

      const now = DateTime.now().toUTC()
      const currentWeekStart = now.startOf('week')
      const paddedRows: { weekStart: string; actualDemand: number }[] = []

      for (let i = 3; i >= 0; i--) {
        const weekStart = currentWeekStart.minus({ weeks: i })
        const key = weekStart.toISO()!
        paddedRows.push({
          weekStart: weekStart.toJSDate().toISOString(),
          actualDemand: salesMap.get(key) ?? 0,
        })
      }

      return paddedRows
    } catch (error) {
      logger.error(
        { err: error },
        'SalesService.getHistoricalDemand: Failed to fetch historical demand'
      )
      throw error
    }
  }

  async getSkuLevelMetrics(skuId: string, storeId?: string) {
    try {
      const now = DateTime.now().toUTC()
      const currentWeekStart = now.startOf('week')

      const weekStarts: string[] = []
      for (let i = 4; i >= 1; i--) {
        weekStarts.push(currentWeekStart.minus({ weeks: i }).toISO()!)
      }

      const predQuery = db
        .from('model_predictions as mp')
        .where('mp.sku_id', skuId)
        .whereIn('mp.week_start', weekStarts)
        .select('mp.week_start', 'mp.predicted_demand')

      if (storeId) {
        predQuery.where('mp.store_id', storeId)
      }

      const predRows = await predQuery
      const predMap = new Map<string, number>()
      for (const r of predRows as any[]) {
        const key = DateTime.fromJSDate(new Date(r.week_start)).toUTC().startOf('week').toISO()!
        predMap.set(key, (predMap.get(key) ?? 0) + Number(r.predicted_demand))
      }

      const fourWeeksAgo = currentWeekStart.minus({ weeks: 4 })
      const actualQuery = db
        .from('customer_order_items as coi')
        .join('customer_orders as co', 'co.id', 'coi.order_id')
        .join('variations as v', 'v.id', 'coi.variation_id')
        .joinRaw(
          `INNER JOIN (SELECT order_id, MAX(created_at) as latest_at FROM order_status_histories GROUP BY order_id) as latest_osh ON latest_osh.order_id = co.id`
        )
        .join('order_status_histories as osh', (join) => {
          join.on('osh.order_id', 'co.id').on('osh.created_at', 'latest_osh.latest_at')
        })
        .whereNotIn('osh.status', this.excludedStatuses)
        .where('v.sku', skuId)
        .where('co.created_at', '>=', fourWeeksAgo.toJSDate())
        .where('co.created_at', '<', currentWeekStart.toJSDate())
        .select(
          db.raw(`DATE_TRUNC('week', co.created_at) AS week_start`),
          db.raw(`SUM(coi.quantity) AS actual_demand`)
        )
        .groupByRaw(`DATE_TRUNC('week', co.created_at)`)

      if (storeId) {
        actualQuery.where('co.warehouse_id', storeId)
      }

      const actualRows = await actualQuery
      const actualMap = new Map<string, number>()
      for (const r of actualRows as any[]) {
        const key = DateTime.fromJSDate(new Date(r.week_start)).toUTC().startOf('week').toISO()!
        actualMap.set(key, Number(r.actual_demand))
      }

      const errors: { actual: number; predicted: number }[] = []
      for (const ws of weekStarts) {
        const actual = actualMap.get(ws) ?? 0
        const predicted = predMap.get(ws) ?? 0
        errors.push({ actual, predicted })
      }

      if (errors.length === 0) {
        return { rmse: null, mape: null, accuracy: null }
      }

      const sumSquaredErrors = errors.reduce(
        (acc, e) => acc + Math.pow(e.actual - e.predicted, 2),
        0
      )
      const rmse = Math.sqrt(sumSquaredErrors / errors.length)

      const sumAbsPercentErrors = errors.reduce((acc, e) => {
        const safeDenominator = e.actual === 0 ? 1 : e.actual
        return acc + Math.abs((e.actual - e.predicted) / safeDenominator)
      }, 0)
      const mape = (sumAbsPercentErrors / errors.length) * 100
      const accuracy = 100 - mape

      return { rmse, mape, accuracy }
    } catch (error) {
      logger.error(
        { err: error },
        'SalesService.getSkuLevelMetrics: Failed to compute SKU-level metrics'
      )
      throw error
    }
  }

  async getForecastVariance(allowedWarehouseIds: string[] | null = null) {
    try {
      const lastWeekStart = db.raw(`DATE_TRUNC('week', NOW() - INTERVAL '1 week')`)
      const lastWeekEnd = db.raw(
        `DATE_TRUNC('week', NOW() - INTERVAL '1 week') + INTERVAL '6 days 23:59:59'`
      )
      const nextWeekStart = db.raw(`DATE_TRUNC('week', NOW())`)

      const predictionsQuery = db
        .from('model_predictions as mp')
        .leftJoin('variations as v', 'v.sku', 'mp.sku_id')
        .joinRaw('LEFT JOIN warehouses as w ON w.id = mp.store_id::uuid')
        .where('mp.week_start', lastWeekStart)
        .select(
          'mp.sku_id',
          'mp.store_id',
          'v.name as product_name',
          'w.name as store_name',
          'mp.predicted_demand'
        )

      if (allowedWarehouseIds && allowedWarehouseIds.length > 0) {
        predictionsQuery.whereIn('mp.store_id', allowedWarehouseIds)
      }

      const predictions = await predictionsQuery

      if (predictions.length === 0) {
        return { overForecasted: [], underForecasted: [] }
      }

      const allSkuIds = predictions.map((p: any) => p.sku_id)

      const actualQuery = db
        .from('customer_order_items as coi')
        .join('customer_orders as co', 'co.id', 'coi.order_id')
        .join('variations as v', 'v.id', 'coi.variation_id')
        .joinRaw(
          `INNER JOIN (SELECT order_id, MAX(created_at) as latest_at FROM order_status_histories GROUP BY order_id) as latest_osh ON latest_osh.order_id = co.id`
        )
        .join('order_status_histories as osh', (join) => {
          join.on('osh.order_id', 'co.id').on('osh.created_at', 'latest_osh.latest_at')
        })
        .whereNotIn('osh.status', this.excludedStatuses)
        .whereBetween('co.created_at', [lastWeekStart, lastWeekEnd])
        .whereIn('v.sku', allSkuIds)
        .select('v.sku as sku_id', 'co.warehouse_id as store_id')
        .sum('coi.quantity as actual_demand')
        .groupBy('v.sku', 'co.warehouse_id')

      if (allowedWarehouseIds && allowedWarehouseIds.length > 0) {
        actualQuery.whereIn('co.warehouse_id', allowedWarehouseIds)
      }

      const actuals = await actualQuery
      const actualsMap = new Map(actuals.map((a: any) => [`${a.sku_id}|${a.store_id}`, a]))

      const nextWeekPredictionsQuery = db
        .from('model_predictions as mp')
        .whereIn('mp.sku_id', allSkuIds)
        .where('mp.week_start', nextWeekStart)
        .select('mp.sku_id', 'mp.store_id', 'mp.predicted_demand as next_week_predicted_demand')

      if (allowedWarehouseIds && allowedWarehouseIds.length > 0) {
        nextWeekPredictionsQuery.whereIn('mp.store_id', allowedWarehouseIds)
      }

      const nextWeekPredictions = await nextWeekPredictionsQuery

      const forecastDemandQuery = db
        .from('model_predictions as mp')
        .whereIn('mp.sku_id', allSkuIds)
        .where('mp.week_start', '>=', db.raw(`DATE_TRUNC('week', NOW())`))
        .where('mp.week_start', '<=', db.raw(`DATE_TRUNC('week', NOW()) + INTERVAL '3 weeks'`))
        .select(
          'mp.sku_id',
          'mp.store_id',
          db.raw('SUM(mp.predicted_demand) / 4.0 as forecasted_demand')
        )
        .groupBy('mp.sku_id', 'mp.store_id')

      if (allowedWarehouseIds && allowedWarehouseIds.length > 0) {
        forecastDemandQuery.whereIn('mp.store_id', allowedWarehouseIds)
      }

      const forecasts = await forecastDemandQuery
      const forecastMap = new Map(forecasts.map((f: any) => [`${f.sku_id}|${f.store_id}`, f]))

      const warehouseStocksQuery = db
        .from('warehouse_stocks as ws')
        .join('variations as v2', 'v2.id', 'ws.variation_id')
        .whereIn('v2.sku', allSkuIds)
        .select('v2.sku as sku', 'ws.warehouse_id', db.raw('SUM(ws.good) as current_stock'))
        .groupBy('v2.sku', 'ws.warehouse_id')

      if (allowedWarehouseIds && allowedWarehouseIds.length > 0) {
        warehouseStocksQuery.whereIn('ws.warehouse_id', allowedWarehouseIds)
      }

      const warehouseStocks = await warehouseStocksQuery
      const stockMap = new Map(warehouseStocks.map((s: any) => [`${s.sku}|${s.warehouse_id}`, s]))

      const avgDemandQuery = db
        .from('customer_order_items as coi')
        .join('customer_orders as co', 'co.id', 'coi.order_id')
        .join('variations as v', 'v.id', 'coi.variation_id')
        .whereIn('v.sku', allSkuIds)
        .where('co.created_at', '>=', db.raw(`DATE_TRUNC('week', NOW() - INTERVAL '4 weeks')`))
        .where('co.created_at', '<', db.raw(`DATE_TRUNC('week', NOW())`))
        .whereNotIn('co.id', (subquery) => {
          subquery
            .from('order_status_histories as osh')
            .select('osh.order_id')
            .whereIn('osh.status', this.excludedStatuses)
            .whereRaw(
              'osh.created_at = (SELECT MAX(osh2.created_at) FROM order_status_histories osh2 WHERE osh2.order_id = osh.order_id)'
            )
        })
        .select('v.sku as sku', 'co.warehouse_id', db.raw('SUM(coi.quantity) / 4.0 as avg_demand'))
        .groupBy('v.sku', 'co.warehouse_id')

      if (allowedWarehouseIds && allowedWarehouseIds.length > 0) {
        avgDemandQuery.whereIn('co.warehouse_id', allowedWarehouseIds)
      }

      const avgDemands = await avgDemandQuery
      const avgDemandMap = new Map(avgDemands.map((d: any) => [`${d.sku}|${d.warehouse_id}`, d]))

      const nextWeekMap = new Map(
        nextWeekPredictions.map((p: any) => [`${p.sku_id}|${p.store_id}`, p])
      )

      const varianceItems: any[] = predictions
        .map((p: any) => {
          const key = `${p.sku_id}|${p.store_id}`
          const actual = actualsMap.get(key)
          const nextPred = nextWeekMap.get(key)
          const stock = stockMap.get(key)
          const avgDemand = avgDemandMap.get(key)
          const forecast = forecastMap.get(key)

          const actualDemand = actual ? Number(actual.actual_demand) : 0
          const predictedDemand = Number(p.predicted_demand)
          const variance = actualDemand - predictedDemand
          const variancePercent = predictedDemand > 0 ? (variance / predictedDemand) * 100 : 0

          return {
            skuId: p.sku_id,
            productName: p.product_name ?? null,
            storeId: p.store_id,
            storeName: p.store_name ?? null,
            actualDemand,
            predictedDemand,
            variance,
            variancePercent,
            nextWeekPredictedDemand: nextPred ? Number(nextPred.next_week_predicted_demand) : null,
            forecastedDemand: forecast ? Number(forecast.forecasted_demand) : 0,
            currentStock: stock ? Number(stock.current_stock) : null,
            last4WeeksAvgDemand: avgDemand ? Number(avgDemand.avg_demand) : 0,
          }
        })
        .filter(Boolean)

      const overForecasted = [...varianceItems]
        .filter((item: any) => item.variance <= -0.5)
        .sort((a: any, b: any) => a.variance - b.variance)

      const underForecasted = [...varianceItems]
        .filter((item: any) => item.variance >= 0.5)
        .sort((a: any, b: any) => b.variance - a.variance)

      return { overForecasted, underForecasted }
    } catch (error) {
      logger.error({ err: error }, 'SalesService.getForecastVariance: Failed to compute variance')
      throw error
    }
  }
}
