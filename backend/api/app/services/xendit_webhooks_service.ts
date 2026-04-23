import logger from '@adonisjs/core/services/logger'
import { inject } from '@adonisjs/core'
import PaymentApprovalsService from '#services/payment_approvals_service'
import PaymentApproval from '#models/payment_approval'
import CustomerOrder from '#models/customer_order'
import { PaymentApprovalStatus, PaymentApprovalType } from '@pentacore/models'

@inject()
export class XenditWebhooksService {
  constructor(protected paymentApprovals: PaymentApprovalsService) {}

  async handleWebhook(payload: any) {
    const event = payload.event
    const data = payload.data
    const metadata = data?.metadata || payload.metadata

    logger.info('Received Xendit webhook', { event, referenceId: data?.reference_id })

    if (event === 'payment.succeeded' || event === 'payment_request.succeeded') {
      logger.info('Xendit success event data', { event, metadata })

      if (metadata?.type === 'WALLET_TOPUP') {
        await this.handleWalletTopup(data, metadata)
      } else if (metadata?.type === 'CUSTOMER_ORDER') {
        await this.handleCustomerOrder(data, metadata)
      }
    }
  }

  private async handleWalletTopup(data: any, metadata: any) {
    const userId = metadata.userId
    const amount = data.amount

    if (typeof userId !== 'string' || typeof amount !== 'number' || !data.reference_id) {
      logger.warn('Skipping wallet top-up webhook with incomplete metadata', {
        userId,
        amount,
        referenceId: data.reference_id,
      })
      return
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

  private async handleCustomerOrder(data: any, metadata: any) {
    const orderId = metadata.orderId ?? data.reference_id

    if (!orderId) {
      logger.warn('Xendit CUSTOMER_ORDER webhook missing orderId in metadata', { metadata })
      return
    }

    const order = await CustomerOrder.find(orderId)
    if (!order) {
      logger.warn('Xendit CUSTOMER_ORDER webhook: order not found', { orderId })
      return
    }

    // Prevent duplicate approvals for the same xendit payment
    const existing = await PaymentApproval.query()
      .where('targetType', PaymentApprovalType.CUSTOMER_ORDER_PAYMENT)
      .where('targetId', orderId)
      .first()

    if (existing) {
      logger.info('PaymentApproval already exists for order, skipping', { orderId })
      return
    }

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

    logger.info('Customer order Xendit payment queued for staff approval', {
      orderId,
    })
  }
}
