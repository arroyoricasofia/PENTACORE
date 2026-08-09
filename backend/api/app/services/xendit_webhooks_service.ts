import { inject } from '@adonisjs/core'
import PaymentApprovalsService from '#services/payment_approvals_service'
import { CustomerOrdersService } from '#services/customer_orders_service'
import CustomerPaymentMethodsService from '#services/customer_payment_methods_service'
import { NotificationsService } from '#services/notifications_service'
import PaymentApproval from '#models/payment_approval'
import PaymentApprovalHistory from '#models/payment_approval_history'
import CustomerOrder from '#models/customer_order'
import RefundRequest from '#models/refund_request'
import {
  PaymentApprovalStatus,
  PaymentApprovalType,
  PaymentChannel,
  PaymentDestination,
  RefundRequestStatus,
} from '@pentacore/models'
import logger from '@adonisjs/core/services/logger'
import { toError } from '#helpers/to_error'
import transmit from '@adonisjs/transmit/services/main'
const paymentLogger = logger.use('payments')

@inject()
export class XenditWebhooksService {
  constructor(
    protected paymentApprovals: PaymentApprovalsService,
    protected customerOrders: CustomerOrdersService,
    protected customerPaymentMethods: CustomerPaymentMethodsService,
    protected notifications: NotificationsService
  ) {}

  async handleWebhook(payload: any) {
    const event = payload.event
    const data = payload.data
    const metadata = data?.metadata || payload.metadata

    paymentLogger.info({ event, referenceId: data?.reference_id }, 'Received Xendit webhook')

    if (event?.startsWith('payment_method.')) {
      await this.handlePaymentMethodWebhook(payload)
      return
    }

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
      return
    }

    if (event === 'refund.succeeded') {
      await this.handleRefundSuccess(data)
      return
    }

    if (event === 'refund.failed') {
      await this.handleRefundFailure(data)
      return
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
      xenditPaymentId: data.id,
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

    try {
      const approval = await PaymentApproval.create({
        targetType: PaymentApprovalType.CUSTOMER_ORDER_PAYMENT,
        targetId: orderId,
        status: PaymentApprovalStatus.PENDING,
        channel: PaymentChannel.DIRECT_BANK,
        destination: PaymentDestination.BPI,
        requestedByUserId: order.userId ?? null,
        source: 'xendit',
        xenditReferenceId: data.reference_id,
        xenditPaymentId: data.id,
        amount: data.amount,
        paymentMethod: order.paymentMethodType ?? metadata.method ?? 'UNKNOWN',
      })

      await PaymentApprovalHistory.create({
        approvalId: approval.id,
        status: PaymentApprovalStatus.PENDING,
      })
    } catch (error: unknown) {
      const parsedError = toError(error) as Error & { code?: string }
      if (parsedError.code === '23505') {
        paymentLogger.info(
          { orderId },
          'PaymentApproval already exists due to concurrent creation (handled webhook)'
        )
      } else {
        throw error
      }
    }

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

  async handlePaymentMethodWebhook(payload: any) {
    const event = payload.event
    const data = payload.data

    paymentLogger.info(
      { event, paymentMethodId: data?.id },
      'Received Xendit payment method webhook'
    )

    const allowedEvents = new Set([
      'payment_method.activated',
      'payment_method.expired',
      'payment_method.failed',
      'payment_method.requires_action',
    ])

    if (allowedEvents.has(event) && data) {
      await this.customerPaymentMethods.handleXenditWebhook(data)
    }
  }

  private async handleRefundSuccess(data: any) {
    const referenceId = data?.reference_id
    if (!referenceId || !referenceId.startsWith('refund-')) {
      paymentLogger.info({ referenceId }, 'Ignoring non-matching refund webhook')
      return
    }

    const refundRequestId = Number(referenceId.split('-')[1])
    const refundRequest = await RefundRequest.find(refundRequestId)
    if (!refundRequest) {
      paymentLogger.warn({ refundRequestId }, 'RefundRequest not found for success webhook')
      return
    }

    paymentLogger.info({ refundRequestId }, 'Refund webhook: marking request as COMPLETED')
    refundRequest.status = RefundRequestStatus.COMPLETED
    await refundRequest.save()

    // Broadcast update to real-time UI subscribers
    transmit.broadcast(`refunds/${refundRequestId}`, { status: RefundRequestStatus.COMPLETED })

    // Notify customer
    if (refundRequest.customerId) {
      this.notifications
        .create({
          userId: refundRequest.customerId,
          title: 'Refund Completed',
          content: `Your refund of ₱${Number(refundRequest.totalRefund).toFixed(2)} has been successfully credited back to your original payment method.`,
          actionUrl: `/account/returns/${refundRequest.id}/details`,
          notificationType: 'REFUND_COMPLETED',
        })
        .catch((err) => paymentLogger.error({ err }, 'Failed to send refund success notification'))
    }
  }

  private async handleRefundFailure(data: any) {
    const referenceId = data?.reference_id
    if (!referenceId || !referenceId.startsWith('refund-')) {
      paymentLogger.info({ referenceId }, 'Ignoring non-matching refund failure webhook')
      return
    }

    const refundRequestId = Number(referenceId.split('-')[1])
    const refundRequest = await RefundRequest.find(refundRequestId)
    if (!refundRequest) {
      paymentLogger.warn({ refundRequestId }, 'RefundRequest not found for failure webhook')
      return
    }

    paymentLogger.warn(
      { refundRequestId, data },
      'Refund webhook: refund failed, reverting status to AWAITING_PAYOUT'
    )
    refundRequest.status = RefundRequestStatus.AWAITING_PAYOUT
    refundRequest.payoutConfirmedBy = null
    refundRequest.payoutConfirmedAt = null
    const failureCode = data.failure_code ? ` (Code: ${data.failure_code})` : ''
    refundRequest.notes = `Xendit Refund failed${failureCode}`.slice(0, 500)
    await refundRequest.save()

    // Broadcast update to real-time UI subscribers
    transmit.broadcast(`refunds/${refundRequestId}`, {
      status: RefundRequestStatus.AWAITING_PAYOUT,
      error: data.failure_code || 'FAILED',
    })
  }
}
