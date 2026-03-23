import { type CustomerOrderReleaseIndex } from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import CustomerOrder from '#models/customer_order'
import { CustomerOrderStatus } from '@pentacore/models'

export class CustomerOrderReleasesService {
  async index(request: CustomerOrderReleaseIndex) {
    logger.info('Requesting to CustomerOrderReleasesService', request)

    const query = CustomerOrder.query()
      .orderByRaw(
        `
        CASE (
          SELECT status
          FROM order_status_histories
          WHERE order_status_histories.order_id = customer_orders.id
          ORDER BY created_at DESC
          LIMIT 1
        )
          WHEN '${CustomerOrderStatus.FOR_PICKUP}' THEN 1
          WHEN '${CustomerOrderStatus.FOR_DELIVERY}' THEN 1
          WHEN '${CustomerOrderStatus.IN_TRANSIT}' THEN 2
          WHEN '${CustomerOrderStatus.DELIVERED}' THEN 3
          WHEN '${CustomerOrderStatus.COMPLETED}' THEN 5
          ELSE 4
        END ASC
      `
      )
      .orderBy('created_at', 'desc')

    if (request.warehouseId) {
      query.where('warehouse_id', request.warehouseId)
    }

    if (request.query) {
      query.where((builder: any) => {
        builder
          .whereILike('id', `%${request.query}%`)
          .orWhereILike('customer_email', `%${request.query}%`)
          .orWhereILike('customer_phone', `%${request.query}%`)
          .orWhereHas('releaseForms', (releaseQuery: any) => {
            // Search through related release forms
            releaseQuery.whereILike('release_number', `%${request.query}%`)
          })
      })
    }

    if (request.range?.fromDate) {
      query.where('created_at', '>=', request.range.fromDate)
    }

    if (request.range?.toDate) {
      query.where('created_at', '<=', request.range.toDate)
    }

    if (request.status && request.status.length > 0) {
      const placeholders = request.status.map(() => '?').join(', ')
      query.whereRaw(
        `(
          SELECT status
          FROM order_status_histories
          WHERE order_status_histories.order_id = customer_orders.id
          ORDER BY created_at DESC
          LIMIT 1
        ) IN (${placeholders})`,
        request.status
      )
    }

    logger.info('Successfully fetched customer orders for releases, applying pagination')
    const paginated = await query.paginate(request.page, request.pageSize)
    return paginated.toJSON()
  }

  async beginProcessing() {}

  async cancelProcessing() {}

  async addToQueue() {}

  async createReleaseForm() {}

  async getOrderReleases(orderId: string) {
    logger.info(`Fetching customer order and its release forms for order ID: ${orderId}`)
    const order = await CustomerOrder.query()
      .where('id', orderId)
      .preload('items')
      .preload('statusHistory')
      .preload('releaseForms', (releaseQuery) => {
        releaseQuery.preload('items')
      })
      .firstOrFail()

    logger.info(`Successfully fetched release details for order ID: ${orderId}`)
    return order.toJSON()
  }

  async downloadReleaseForm() {}
}
