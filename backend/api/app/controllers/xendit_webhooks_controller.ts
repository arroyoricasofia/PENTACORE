import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import logger from '@adonisjs/core/services/logger'
import env from '#start/env'
import PaymentApprovalsService from '#services/payment_approvals_service'
import PaymentApproval from '#models/payment_approval'
import CustomerOrder from '#models/customer_order'
import { PaymentApprovalStatus, PaymentApprovalType } from '@pentacore/models'

@inject()
export default class XenditWebhooksController {
  constructor(protected paymentApprovals: PaymentApprovalsService) {}

  async receive({ request, response }: HttpContext) {
    logger.info('Xendit webhook hit', {
      headers: request.headers(),
      body: request.body(),
    })
    const callbackToken = request.header('x-callback-token')
    const xenditToken = env.get('XENDIT_WEBHOOK_TOKEN')

    if (xenditToken && callbackToken !== xenditToken) {
      logger.warn('Xendit webhook unauthorized token')
      return response.unauthorized('Invalid callback token')
    }

    const payload = request.body()
    const event = payload.event

    logger.info('Received Xendit webhook', { event, referenceId: payload.data?.reference_id })

    if (event === 'payment.succeeded' || event === 'payment_request.succeeded') {
      const data = payload.data
      const metadata = data.metadata || payload.metadata

      logger.info('Xendit success event data', { event, metadata })

      // ── Wallet top-up ───────────────────────────────────────────────────────
      if (metadata?.type === 'WALLET_TOPUP') {
        const userId = metadata.userId
        const amount = data.amount

        if (typeof userId !== 'string' || typeof amount !== 'number' || !data.reference_id) {
          logger.warn('Skipping wallet top-up webhook with incomplete metadata', {
            userId,
            amount,
            referenceId: data.reference_id,
          })
          return response.ok('Ignored')
        }

        await this.paymentApprovals.createForWalletCashIn({
          userId,
          amount,
          referenceId: data.reference_id,
        })

        logger.info('Wallet top-up queued for payment approval', {
          userId,
          amount,
          referenceId: data.reference_id,
        })
      }

      // ── Customer Order payment ───────────────────────────────────────────────
      if (metadata?.type === 'CUSTOMER_ORDER') {
        const orderId = metadata.orderId ?? data.reference_id

        if (!orderId) {
          logger.warn('Xendit CUSTOMER_ORDER webhook missing orderId in metadata', { metadata })
          return response.ok('Ignored')
        }

        const order = await CustomerOrder.find(orderId)
        if (!order) {
          logger.warn('Xendit CUSTOMER_ORDER webhook: order not found', { orderId })
          return response.ok('Ignored')
        }

        // Prevent duplicate approvals for the same xendit payment
        const existing = await PaymentApproval.query()
          .where('targetType', PaymentApprovalType.CUSTOMER_ORDER_PAYMENT)
          .where('targetId', orderId)
          .first()

        if (existing) {
          logger.info('PaymentApproval already exists for order, skipping', { orderId })
          return response.ok('Duplicate ignored')
        }

        // Queue a payment approval for staff review in the Portal instead of auto-approving.
        // This allows staff to cross-reference the Xendit payment before releasing the order.
        await PaymentApproval.create({
          targetType: PaymentApprovalType.CUSTOMER_ORDER_PAYMENT,
          targetId: orderId,
          status: PaymentApprovalStatus.PENDING,
          requestedByUserId: order.userId ?? null,
          metadata: {
            source: 'xendit',
            xenditReferenceId: data.reference_id,
            xenditPaymentId: data.id,
            amount: data.amount,
            currency: data.currency,
            paymentMethod: metadata.method ?? 'UNKNOWN',
            channel: data.payment_method?.type ?? null,
          },
        })

        logger.info('Customer order Xendit payment queued for staff approval in Portal', {
          orderId,
        })
      }
    }

    return response.ok('Received')
  }
}
