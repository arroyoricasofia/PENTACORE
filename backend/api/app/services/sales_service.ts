import { type SalesIndexRequest } from '@pentacore/validators'
import { CustomerOrderStatus } from '@pentacore/models'
import logger from '@adonisjs/core/services/logger'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'

export class SalesService {
  async getSales(request: SalesIndexRequest) {
    const fromDate = request.fromDate ?? DateTime.now().startOf('month').toJSDate()
    const toDate = request.toDate ?? DateTime.now().toJSDate()

    logger.info('Retrieving sales from %s to %s', fromDate, toDate)

    const excludedStatuses = [
      CustomerOrderStatus.CANCELLED,
      CustomerOrderStatus.RETURNED,
      CustomerOrderStatus.FOR_RETURN,
      CustomerOrderStatus.FAILED_TRANSIT,
    ]

    const result = await db
      .from('customer_orders as co')
      .whereBetween('co.created_at', [fromDate, toDate])
      .whereNotIn('co.id', (subquery) => {
        subquery
          .from('order_status_histories as osh')
          .select('osh.order_id')
          .whereIn('osh.status', excludedStatuses)
          .whereRaw(
            'osh.created_at = (SELECT MAX(osh2.created_at) FROM order_status_histories osh2 WHERE osh2.order_id = osh.order_id)'
          )
      })
      .sum('co.total_amount as totalSales')
      .sum(db.raw('COALESCE(co.shipping_amount, 0) as "totalShipping"'))
      .count('* as orderCount')
      .first()

    const totalSales = Number.parseFloat(result?.totalSales ?? '0')
    const totalShipping = Number.parseFloat(result?.totalShipping ?? '0')
    const orderCount = Number.parseInt(result?.orderCount ?? '0', 10)

    logger.info(
      'Sales summary: totalSales=%d, totalShipping=%d, orderCount=%d',
      totalSales,
      totalShipping,
      orderCount
    )

    return {
      fromDate:
        fromDate instanceof Date ? fromDate.toISOString() : DateTime.fromJSDate(fromDate).toISO(),
      toDate: toDate instanceof Date ? toDate.toISOString() : DateTime.fromJSDate(toDate).toISO(),
      totalSales,
      totalShipping,
      orderCount,
    }
  }
}
