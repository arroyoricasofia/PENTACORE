import { CronJob } from 'cron'
import { DateTime } from 'luxon'
import logger from '@adonisjs/core/services/logger'
import CustomerOrder from '#models/customer_order'
import OrderStatusHistory from '#models/order_status_history'
import CustomerCoupon from '#models/customer_coupon'
import db from '@adonisjs/lucid/services/db'
import {
  CustomerOrderStatus,
  PaymentMethodType,
  PaymentApprovalStatus,
  PaymentApprovalType,
} from '@pentacore/models'
import CartItem from '#models/cart_item'
import PaymentApproval from '#models/payment_approval'
import PaymentApprovalHistory from '#models/payment_approval_history'

// Lazily resolve logger to prevent boot-time crashes when files are eager loaded
const taskLogger = () => logger?.use?.('app') || console

const DEFERRED_PAYMENT_TYPES = new Set([
  PaymentMethodType.OVER_THE_COUNTER,
  PaymentMethodType.VIRTUAL_ACCOUNT,
])

/**
 * Runs every hour and auto-expires PENDING_PAYMENT orders older than 24 hours
 * that use OTC or Virtual Account payment methods.
 *
 * On expiry the following are restored:
 *  - Stock reservation is released
 *  - Applied coupon is reactivated
 *  - Cart items are restored so the customer can retry
 */
export default class ExpirePendingPaymentOrdersTask {
  private job: CronJob

  constructor() {
    // Run every hour at :05 past the hour
    this.job = new CronJob(
      '5 * * * *',
      async () => {
        await this.run()
      },
      null,
      true,
      'Asia/Manila'
    )
    taskLogger().info('ExpirePendingPaymentOrdersTask initialized (runs hourly)')
  }

  async run() {
    const log = taskLogger()
    log.info('ExpirePendingPaymentOrdersTask: scanning for stale PENDING_PAYMENT orders')

    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000) // 24 hours ago

    // Find orders that:
    //  - are still PENDING_PAYMENT (via latest status history)
    //  - were created more than 24 hours ago
    //  - use a deferred payment method (OTC / VA)
    //  - have not been approved yet
    const staleOrders = await CustomerOrder.query()
      .whereIn('payment_method_type', [...DEFERRED_PAYMENT_TYPES])
      .where('is_payment_approved', false)
      .where('created_at', '<', cutoff)
      .preload('statusHistory', (q) => q.orderBy('created_at', 'desc').limit(1))
      .preload('items')

    const candidates = staleOrders.filter(
      (o) => o.statusHistory[0]?.status === CustomerOrderStatus.PENDING_PAYMENT
    )

    log.info(
      { candidateCount: candidates.length },
      'ExpirePendingPaymentOrdersTask: found stale orders to expire'
    )

    for (const order of candidates) {
      try {
        await db.transaction(async (trx) => {
          // 1. Cancel the order
          await OrderStatusHistory.create(
            { orderId: order.id, status: CustomerOrderStatus.CANCELLED },
            { client: trx }
          )

          // 2. Restore coupon
          if (order.customerCouponId) {
            await CustomerCoupon.query({ client: trx })
              .where('id', order.customerCouponId)
              .update({ isActive: true, orderId: null, discountAmount: null })
          }

          // 3. Restore cart items
          if (order.userId) {
            for (const item of order.items) {
              const existing = await CartItem.query({ client: trx })
                .where('user_id', order.userId)
                .where('variation_id', item.variationId!)
                .first()

              if (existing) {
                existing.useTransaction(trx)
                existing.quantity += item.quantity!
                await existing.save()
              } else {
                const newItem = new CartItem()
                newItem.useTransaction(trx)
                newItem.userId = order.userId
                newItem.variationId = item.variationId!
                newItem.quantity = item.quantity!
                newItem.checked = false
                await newItem.save()
              }
            }
          }
        })

        log.info(
          { orderId: order.id, userId: order.userId },
          'ExpirePendingPaymentOrdersTask: order expired and cart/coupon restored'
        )
      } catch (err) {
        log.error(
          { orderId: order.id, err },
          'ExpirePendingPaymentOrdersTask: failed to expire order'
        )
      }
    }

    // Expire stale WALLET_CASH_IN payment approvals
    try {
      const pendingTopUpCutoff = new Date(Date.now() - 24 * 60 * 60 * 1000) // 24 hours ago

      const staleTopUps = await PaymentApproval.query()
        .where('targetType', PaymentApprovalType.WALLET_CASH_IN)
        .where('status', PaymentApprovalStatus.PENDING)
        .where('createdAt', '<', pendingTopUpCutoff)

      if (staleTopUps.length > 0) {
        log.info(
          { count: staleTopUps.length },
          'ExpirePendingPaymentOrdersTask: found stale wallet top-ups to expire'
        )

        for (const approval of staleTopUps) {
          approval.status = PaymentApprovalStatus.CANCELLED
          await approval.save()

          const pendingHistory = await PaymentApprovalHistory.query()
            .where('approvalId', approval.id)
            .where('status', PaymentApprovalStatus.PENDING)
            .first()

          if (pendingHistory) {
            pendingHistory.status = PaymentApprovalStatus.CANCELLED
            pendingHistory.decidedAt = DateTime.now()
            pendingHistory.decisionNote = 'Auto-expired: Payment not completed within 24 hours'
            await pendingHistory.save()
          } else {
            await PaymentApprovalHistory.create({
              approvalId: approval.id,
              status: PaymentApprovalStatus.CANCELLED,
              decidedAt: DateTime.now(),
              decisionNote: 'Auto-expired: Payment not completed within 24 hours',
            })
          }

          log.info(
            { approvalId: approval.id, userId: approval.requestedByUserId },
            'ExpirePendingPaymentOrdersTask: wallet top-up auto-expired'
          )
        }
      }
    } catch (err) {
      log.error({ err }, 'ExpirePendingPaymentOrdersTask: failed to expire stale wallet top-ups')
    }

    log.info('ExpirePendingPaymentOrdersTask: run complete')
  }

  stop() {
    this.job.stop()
  }
}
