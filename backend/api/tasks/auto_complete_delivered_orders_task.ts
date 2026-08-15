import { CronJob } from 'cron'
import { DateTime } from 'luxon'
import logger from '@adonisjs/core/services/logger'
import CustomerOrder from '#models/customer_order'
import OrderStatusHistory from '#models/order_status_history'
import db from '@adonisjs/lucid/services/db'
import { CustomerOrderStatus } from '@pentacore/models'
import app from '@adonisjs/core/services/app'

// Lazily resolve logger to prevent boot-time crashes when files are eager loaded
const taskLogger = () => logger?.use?.('app') || console

/**
 * Runs every hour and auto-completes orders that have been in DELIVERED status
 * for more than 3 days (72 hours) without customer confirmation.
 */
export default class AutoCompleteDeliveredOrdersTask {
  private job: CronJob

  constructor() {
    // Run every hour at :20 past the hour
    this.job = new CronJob(
      '20 * * * *',
      async () => {
        await this.run()
      },
      null,
      true,
      'Asia/Manila'
    )
    taskLogger().info('AutoCompleteDeliveredOrdersTask initialized (runs hourly)')
  }

  async run() {
    const log = taskLogger()
    log.info('AutoCompleteDeliveredOrdersTask: scanning for delivered orders pending completion')

    try {
      const cutoff = DateTime.now().minus({ days: 3 }).toJSDate()

      // Find orders whose latest status in history is DELIVERED and was set >= 3 days ago
      const deliveredOrders = await CustomerOrder.query()
        .preload('statusHistory', (q) => q.orderBy('created_at', 'desc').limit(1))
        .whereHas('statusHistory', (q) => {
          q.where('status', CustomerOrderStatus.DELIVERED).where('created_at', '<=', cutoff)
        })

      const eligibleOrders = deliveredOrders.filter((order) => {
        const latestHistory = order.statusHistory[0]
        if (
          !latestHistory ||
          latestHistory.status !== CustomerOrderStatus.DELIVERED ||
          !latestHistory.createdAt
        ) {
          return false
        }
        return new Date(latestHistory.createdAt.toString()).getTime() <= cutoff.getTime()
      })

      log.info(
        { eligibleCount: eligibleOrders.length },
        'AutoCompleteDeliveredOrdersTask: found delivered orders to auto-complete'
      )

      if (eligibleOrders.length === 0) {
        return
      }

      // Lazily resolve NotificationsService to prevent eager loading crashes
      let notificationsService: any = null
      try {
        const { NotificationsService } = await import('#services/notifications_service')
        notificationsService = await app.container.make(NotificationsService)
      } catch (err) {
        log.error(
          { err },
          'AutoCompleteDeliveredOrdersTask: failed to resolve NotificationsService'
        )
      }

      for (const order of eligibleOrders) {
        try {
          await db.transaction(async (trx) => {
            // 1. Create COMPLETED status history
            await OrderStatusHistory.create(
              { orderId: order.id, status: CustomerOrderStatus.COMPLETED },
              { client: trx }
            )

            // 2. Dispatch notification to customer
            if (order.userId && notificationsService) {
              notificationsService
                .create({
                  userId: order.userId,
                  title: 'Order Completed',
                  content: `Your order ${order.trackingId} has been automatically marked as completed after 3 days of delivery.`,
                  actionUrl: `/account/orders/${order.id}/details`,
                  notificationType: 'ORDER_COMPLETED',
                })
                .catch((err: unknown) =>
                  log.error(
                    { orderId: order.id, err },
                    'AutoCompleteDeliveredOrdersTask: failed to send customer notification'
                  )
                )
            }
          })

          log.info(
            { orderId: order.id, trackingId: order.trackingId },
            'AutoCompleteDeliveredOrdersTask: auto-completed delivered order'
          )
        } catch (err) {
          log.error(
            { orderId: order.id, err },
            'AutoCompleteDeliveredOrdersTask: failed to auto-complete order'
          )
        }
      }
    } catch (err) {
      log.error(
        { err },
        'AutoCompleteDeliveredOrdersTask: failed to execute scanning/completion run'
      )
    }

    log.info('AutoCompleteDeliveredOrdersTask: run complete')
  }

  stop() {
    this.job.stop()
  }
}
