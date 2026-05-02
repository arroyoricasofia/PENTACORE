import { inject } from '@adonisjs/core'
import PaymentApprovalsService from '#services/payment_approvals_service'
import { CustomerOrdersService } from '#services/customer_orders_service'
import PaymentApproval from '#models/payment_approval'
import CustomerOrder from '#models/customer_order'
import { PaymentApprovalStatus, PaymentApprovalType } from '@pentacore/models'
import logger from '@adonisjs/core/services/logger'
const paymentLogger = logger.use('payments')

@inject()
export class XenditWebhooksService {
  constructor(
    protected paymentApprovals: PaymentApprovalsService,
    protected customerOrders: CustomerOrdersService
  ) {}

  async handleWebhook(payload: any) {
    const event = payload.event
    const data = payload.data
    const metadata = data?.metadata || payload.metadata

    paymentLogger.info({ event, referenceId: data?.reference_id }, 'Received Xendit webhook')

    if (event === 'payment.succeeded' || event === 'payment_request.succeeded') {
      paymentLogger.info({ event, metadata }, 'Xendit success event data')

      if (metadata?.type === 'WALLET_TOPUP') {
        await this.handleWalletTopup(data, metadata)
      } else if (metadata?.type === 'CUSTOMER_ORDER') {
        await this.handleCustomerOrder(data, metadata)
      }
      return
    }

    const failedEvents = new Set([
      'payment.failed',
      'payment_request.failed',
      'payment.expired',
      'payment_request.expired',
      'payment.canceled',
      'payment_request.canceled',
      'payment.cancelled',
      'payment_request.cancelled',
    ])

    if (failedEvents.has(event) && metadata?.type === 'CUSTOMER_ORDER') {
      await this.handleCustomerOrderFailure(data, metadata, event)
    }
  }

  private async handleWalletTopup(data: any, metadata: any) {
    const userId = metadata.userId
    const amount = data.amount

    if (typeof userId !== 'string' || typeof amount !== 'number' || !data.reference_id) {
      paymentLogger.warn(
        {
          userId,
          amount,
          referenceId: data.reference_id,
        },
        'Skipping wallet top-up webhook with incomplete metadata'
      )
      return
    }

    await this.paymentApprovals.createForWalletCashIn({
      userId,
      amount,
      referenceId: data.reference_id,
      paymentMethod: metadata.paymentMethod,
      channel: metadata.channel,
    })

    paymentLogger.info(
      {
        userId,
        amount,
        referenceId: data.reference_id,
      },
      'Wallet top-up queued for payment approval'
    )
  }

  private async handleCustomerOrder(data: any, metadata: any) {
    const orderId = metadata.orderId ?? data.reference_id

    if (!orderId) {
      paymentLogger.warn({ metadata }, 'Xendit CUSTOMER_ORDER webhook missing orderId in metadata')
      return
    }

    const order = await CustomerOrder.find(orderId)
    if (!order) {
      paymentLogger.warn({ orderId }, 'Xendit CUSTOMER_ORDER webhook: order not found')
      return
    }

    // Prevent duplicate approvals for the same xendit payment
    const existing = await PaymentApproval.query()
      .where('targetType', PaymentApprovalType.CUSTOMER_ORDER_PAYMENT)
      .where('targetId', orderId)
      .first()

    if (existing) {
      paymentLogger.info({ orderId }, 'PaymentApproval already exists for order, skipping')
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
        paymentMethod: order.paymentMethodType ?? metadata.method ?? 'UNKNOWN',
        channel: order.channelCode ?? data.payment_method?.type ?? null,
      },
    })

    paymentLogger.info(
      {
        orderId,
      },
      'Customer order Xendit payment queued for staff approval'
    )
  }

  private async handleCustomerOrderFailure(data: any, metadata: any, event: string) {
    const orderId = metadata.orderId ?? data.reference_id

    if (!orderId) {
      paymentLogger.warn(
        { metadata, event },
        'Xendit failed CUSTOMER_ORDER webhook missing orderId'
      )
      return
    }

    const order = await CustomerOrder.find(orderId)
    if (!order || !order.userId) {
      paymentLogger.warn(
        { orderId, event },
        'Xendit failed CUSTOMER_ORDER webhook: order/user not found'
      )
      return
    }

    try {
      await this.customerOrders.cancelRequest(orderId, order.userId)
      paymentLogger.info(
        { orderId, event },
        'Cancelled unpaid customer order after failed payment event'
      )
    } catch (error) {
      paymentLogger.warn(
        { orderId, event, error },
        'Failed to auto-cancel customer order after failed payment event'
      )
    }
  }
}
