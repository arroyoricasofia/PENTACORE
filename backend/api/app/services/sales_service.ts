import { DateTime } from 'luxon'
import { WarehouseScope, CustomerOrderStatus } from '@pentacore/models'
import type User from '#models/user'
import { type SalesIndexRequest } from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import db from '@adonisjs/lucid/services/db'
import env from '#start/env'

export class SalesService {
  private readonly excludedStatuses = [
    CustomerOrderStatus.CANCELLED,
    CustomerOrderStatus.RETURNED,
    CustomerOrderStatus.FOR_RETURN,
    CustomerOrderStatus.FAILED_TRANSIT,
  ]

  async getSales(request: SalesIndexRequest, user: User) {
    try {
      const fromDate = request.fromDate ?? DateTime.now().startOf('month').toJSDate()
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

      const scopingIds = isRestricted ? allowedWarehouses : null

      const [summary, timeSeries, productPerformance, stockoutRisk] = await Promise.all([
        this.getSalesSummary(fromDate, toDate, scopingIds),
        this.getSalesTimeSeries(fromDate, toDate, scopingIds, request.groupBy),
        this.getProductPerformance(fromDate, toDate, scopingIds, request.limit),
        this.getStockoutRisk(scopingIds),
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
      const query = db
        .from('customer_order_items as coi')
        .join('customer_orders as co', 'co.id', 'coi.order_id')
        .join('variations as v', 'v.id', 'coi.variation_id')
        .select('v.sku', 'v.name as product_name', 'v.price', 'v.buying_price')
        .select(db.raw('SUM(coi.quantity) as quantity_sold'))
        .select(db.raw('SUM(coi.total_amount) as revenue'))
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
        .groupBy('v.sku', 'v.name', 'v.price', 'v.buying_price')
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

        return {
          rank: index + 1,
          sku: r.sku,
          productName: r.product_name,
          cmRatio,
          gmroi: Number.parseFloat(gmroi.toFixed(2)),
          revenue,
          quantitySold,
        }
      })
    } catch (error) {
      logger.error({ err: error }, 'SalesService.getProductPerformance: Error')
      throw error
    }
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
}
