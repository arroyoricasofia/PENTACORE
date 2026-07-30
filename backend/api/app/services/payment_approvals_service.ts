import { inject } from '@adonisjs/core'
import { Exception } from '@adonisjs/core/exceptions'
import app from '@adonisjs/core/services/app'
import logger from '@adonisjs/core/services/logger'
import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import emitter from '@adonisjs/core/services/emitter'
import { TransactionClientContract } from '@adonisjs/lucid/types/database'
import CustomerOrder from '#models/customer_order'
import CustomerProfile from '#models/customer_profile'
import PaymentApproval from '#models/payment_approval'
import OrderStatusHistory from '#models/order_status_history'
import WalletTransaction from '#models/wallet_transaction'
import FulfillmentService from '#services/fulfillment_service'
import StocksService from '#services/stocks_service'
import { NotificationsService } from '#services/notifications_service'
import AuditService from '#services/audit_service'
import { CustomerCartItemsService } from '#services/customer_cart_items_service'
import type User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import {
  CustomerOrderStatus,
  PaymentApprovalStatus,
  PaymentApprovalType,
  WalletTransactionType,
  RefundRequestStatus,
  RefundReason,
  PaymentRequestCurrency,
  SupplyType,
} from '@pentacore/models'
import RefundRequest from '#models/refund_request'
import { PaymentsService } from '#services/payments_service'
import type {
  PaymentApprovalsDecisionRequest,
  PaymentApprovalsIndexRequest,
} from '@pentacore/validators'
import type { WalletCashInMetadata } from '../../types/payment_approvals.js'
import { toError } from '#helpers/to_error'
const paymentLogger = logger.use('payments')

@inject()
export default class PaymentApprovalsService {
  constructor(
    protected fulfillment: FulfillmentService,
    protected notifications: NotificationsService,
    protected audit: AuditService,
    protected cartItems: CustomerCartItemsService,
    protected payments: PaymentsService,
    protected stocks: StocksService
  ) {}
  async index(filters: PaymentApprovalsIndexRequest) {
    paymentLogger.info({ filters }, 'PaymentApprovalsService index called')

    const query = PaymentApproval.query()
      .preload('requestedBy')
      .preload('decidedBy')
      .orderByRaw(`CASE WHEN status = '${PaymentApprovalStatus.PENDING}' THEN 0 ELSE 1 END`)
      .orderBy('created_at', 'desc')

    if (filters.status) {
      query.where('status', filters.status)
    }

    if (filters.targetType) {
      query.where('target_type', filters.targetType)
    }

    const approvals = await query.paginate(filters.page, filters.pageSize)

    paymentLogger.info(
      { count: approvals.length, meta: approvals.getMeta() },
      'PaymentApprovalsService index completed'
    )
    return approvals
  }

  async createForWalletCashIn(metadata: WalletCashInMetadata, actor?: User, ctx?: HttpContext) {
    paymentLogger.info(
      { referenceId: metadata.referenceId, userId: metadata.userId },
      'Creating payment approval for wallet cash-in'
    )
    const existing = await PaymentApproval.query()
      .where('targetType', PaymentApprovalType.WALLET_CASH_IN)
      .where('targetId', metadata.referenceId)
      .first()

    if (existing) {
      paymentLogger.info(
        { approvalId: existing.id, referenceId: metadata.referenceId },
        'Existing wallet cash-in approval found'
      )
      return existing
    }

    try {
      const approval = await PaymentApproval.create({
        targetType: PaymentApprovalType.WALLET_CASH_IN,
        targetId: metadata.referenceId,
        status: PaymentApprovalStatus.PENDING,
        requestedByUserId: metadata.userId,
        metadata,
      })
      paymentLogger.info(
        { approvalId: approval.id, referenceId: metadata.referenceId },
        'Created wallet cash-in payment approval'
      )

      if (actor) {
        await this.audit.log(actor, {
          event: 'payment_approval.created',
          auditableType: 'PaymentApproval',
          auditableId: approval.id,
          newValues: approval.toJSON(),
          ctx,
        })
      }

      return approval
    } catch (error: unknown) {
      const parsedError = toError(error) as Error & { code?: string }
      if (parsedError.code === '23505') {
        paymentLogger.info(
          { referenceId: metadata.referenceId },
          'Wallet cash-in approval created concurrently, returning existing'
        )
        const fallback = await PaymentApproval.query()
          .where('targetType', PaymentApprovalType.WALLET_CASH_IN)
          .where('targetId', metadata.referenceId)
          .firstOrFail()
        return fallback
      }
      throw error
    }
  }

  async decide(
    approvalId: string,
    decidedByUserId: string,
    input: PaymentApprovalsDecisionRequest,
    actor?: User,
    ctx?: HttpContext
  ): Promise<PaymentApproval> {
    paymentLogger.info(
      { approvalId, decidedByUserId, decision: input.decision },
      'Payment approval decision started'
    )
    const trx = await db.transaction()

    const approval = await PaymentApproval.query({ client: trx })
      .where('id', approvalId)
      .preload('requestedBy')
      .preload('decidedBy')
      .forUpdate()
      .firstOrFail()

    const oldValues = approval.toJSON()

    paymentLogger.info(
      {
        approvalId,
        targetType: approval.targetType,
        targetId: approval.targetId,
        currentStatus: approval.status,
      },
      'Payment approval loaded for decision'
    )

    if (approval.status !== PaymentApprovalStatus.PENDING) {
      paymentLogger.warn(
        { approvalId, status: approval.status },
        'Payment approval already decided'
      )
      throw new Exception('This request has already been decided', { status: 409 })
    }

    try {
      if (input.decision === PaymentApprovalStatus.APPROVED) {
        paymentLogger.info(
          { approvalId, targetType: approval.targetType },
          'Applying payment approval'
        )
        await this.applyApproval(trx, approval)
      }

      if (input.decision === PaymentApprovalStatus.REJECTED) {
        paymentLogger.info(
          { approvalId, targetType: approval.targetType },
          'Applying payment rejection'
        )
        await this.applyRejection(trx, approval)
      }

      approval.status = input.decision
      approval.decidedByUserId = decidedByUserId
      approval.decidedAt = DateTime.now()
      approval.decisionNote = input.note ?? null
      await approval.useTransaction(trx).save()

      await trx.commit()

      // Reload to get decimals/relations correctly reflected
      await approval.load('decidedBy')
      await approval.load('requestedBy')

      paymentLogger.info(
        { approvalId, finalStatus: approval.status },
        'Payment approval decision committed'
      )

      if (actor) {
        await this.audit.log(actor, {
          event: 'payment_approval.decided',
          auditableType: 'PaymentApproval',
          auditableId: approval.id,
          oldValues,
          newValues: approval.toJSON(),
          ctx,
        })
      }

      return approval
    } catch (error) {
      await trx.rollback()
      paymentLogger.error(
        { approvalId, decidedByUserId, decision: input.decision, error },
        'Payment approval decision failed'
      )
      throw error
    }
  }

  async applyApproval(trx: TransactionClientContract, approval: PaymentApproval) {
    if (
      approval.targetType === PaymentApprovalType.CUSTOMER_ORDER_PAYMENT ||
      approval.targetType === PaymentApprovalType.QUOTATION_PAYMENT
    ) {
      paymentLogger.info(
        { approvalId: approval.id, targetType: approval.targetType, targetId: approval.targetId },
        'Applying order payment approval'
      )
      const order = await CustomerOrder.query({ client: trx })
        .where('id', approval.targetId)
        .forUpdate()
        .firstOrFail()

      order.isPaymentApproved = true
      await order.save()
      paymentLogger.info({ orderId: order.id }, 'Order payment marked as approved')

      await emitter.emit('order:payment_approved', order)

      // Remove the ordered items from the customer's cart now that payment is confirmed.
      // We only do this for cart-based orders (not direct/Buy Now checkouts).
      if (order.userId && !order.isDirectCheckout) {
        paymentLogger.info(
          { orderId: order.id, userId: order.userId },
          'Clearing cart items for approved cart-based order'
        )
        await order.load('items')
        const itemsToRemove = order.items.map((item) => ({
          variationId: item.variationId!,
          quantity: item.quantity!,
        }))
        await this.cartItems.removeItemsByVariations(order.userId, itemsToRemove, trx)
      }

      const latestStatus = await OrderStatusHistory.query({ client: trx })
        .where('order_id', order.id)
        .orderBy('created_at', 'desc')
        .first()

      if (!latestStatus || latestStatus.status === CustomerOrderStatus.PENDING_PAYMENT) {
        // Initialize as AWAITING_STOCK — the fulfillment engine will promote
        // to FOR_PICKUP / FOR_DELIVERY / PARTIALLY_READY if stock is available.
        await OrderStatusHistory.create(
          {
            orderId: order.id,
            status: CustomerOrderStatus.AWAITING_STOCK,
          },
          { client: trx }
        )
        paymentLogger.info(
          { orderId: order.id, status: CustomerOrderStatus.AWAITING_STOCK },
          'Order status set to AWAITING_STOCK after payment approval'
        )

        // Reserve stock now that payment is approved
        await order.load('items')
        for (const item of order.items) {
          if (order.warehouseId && item.variationId && item.quantity) {
            await this.stocks.reserveStock(
              order.warehouseId,
              item.variationId,
              item.quantity,
              trx,
              SupplyType.GOOD,
              true
            )
          }
        }

        // Trigger FIFO allocation for every item in the order
        const variationIds = new Set(
          order.items.map((item) => item.variationId).filter((id): id is number => id !== null)
        )
        for (const variationId of variationIds) {
          await this.fulfillment.processAllocations(order.warehouseId!, variationId, trx)
        }
      }

      if (order.userId) {
        this.notifications
          .create({
            userId: order.userId,
            title: 'Payment Approved',
            content: `Payment for your order ${order.trackingId} has been approved. We are now processing it.`,
            actionUrl: `/account/orders/${order.id}/details`,
            notificationType: 'ORDER_PAYMENT_APPROVED',
          })
          .catch((err) =>
            paymentLogger.error({ err }, 'Failed to send payment approval notification')
          )
      }

      return
    }

    if (approval.targetType === PaymentApprovalType.WALLET_CASH_IN) {
      paymentLogger.info(
        { approvalId: approval.id, targetId: approval.targetId },
        'Applying wallet cash-in approval'
      )
      const metadata = this.getWalletCashInMetadata(approval)

      const existingTx = await WalletTransaction.query({ client: trx })
        .where('referenceId', metadata.referenceId)
        .first()

      if (existingTx) {
        paymentLogger.info(
          { referenceId: metadata.referenceId },
          'Wallet top-up already applied, skipping duplicate'
        )
        return
      }

      const profile = await CustomerProfile.query({ client: trx })
        .where('userId', metadata.userId)
        .forUpdate()
        .firstOrFail()

      profile.walletBalance = Number(profile.walletBalance) + metadata.amount
      await profile.save()
      paymentLogger.info(
        { userId: metadata.userId, balance: Number(profile.walletBalance) },
        'Wallet balance updated'
      )

      await WalletTransaction.create(
        {
          userId: metadata.userId,
          type: WalletTransactionType.TOPUP,
          amount: metadata.amount,
          balanceAfter: Number(profile.walletBalance),
          description: 'E-Wallet Top-up',
          referenceId: metadata.referenceId,
        },
        { client: trx }
      )
      paymentLogger.info(
        { userId: metadata.userId, referenceId: metadata.referenceId },
        'Wallet top-up transaction created'
      )

      this.notifications
        .create({
          userId: metadata.userId,
          title: 'Top-up Approved',
          content: `Your E-Wallet top-up of ₱ ${metadata.amount.toLocaleString('en-PH', { minimumFractionDigits: 2 })} was successful.`,
          actionUrl: '/account/wallet',
          notificationType: 'WALLET_TOPUP_APPROVED',
        })
        .catch((err) => paymentLogger.error({ err }, 'Failed to send wallet top-up notification'))

      return
    }

    if (approval.targetType === PaymentApprovalType.REFUND) {
      paymentLogger.info(
        { approvalId: approval.id, targetId: approval.targetId },
        'Applying refund payment approval'
      )

      const refundRequest = await RefundRequest.findOrFail(approval.targetId, { client: trx })
      const order = await CustomerOrder.findOrFail(refundRequest.orderId, { client: trx })

      if (!order.xenditId) {
        throw new Exception(
          `Cannot perform Xendit Refund for order ${order.id} without a Xendit ID`,
          { status: 400 }
        )
      }

      await this.payments.createRefund({
        paymentRequestId: order.xenditId,
        referenceId: `refund-${refundRequest.id}`,
        amount: Number(refundRequest.totalRefund),
        reason: RefundReason.OTHERS,
        currency: PaymentRequestCurrency.PHP,
      })

      if (!app.inProduction) {
        paymentLogger.info(
          { refundRequestId: refundRequest.id },
          'Non-production environment: immediately completing refund'
        )
        refundRequest.status = RefundRequestStatus.COMPLETED
        await refundRequest.save()

        if (refundRequest.customerId) {
          this.notifications
            .create({
              userId: refundRequest.customerId,
              title: 'Refund Completed',
              content: `Your refund of ₱${Number(refundRequest.totalRefund).toFixed(2)} has been successfully credited back to your original payment method.`,
              actionUrl: `/account/returns/${refundRequest.id}/details`,
              notificationType: 'REFUND_COMPLETED',
            })
            .catch((err) =>
              paymentLogger.error({ err }, 'Failed to send simulated refund success notification')
            )
        }
      }

      return
    }

    paymentLogger.error(
      { approvalId: approval.id, targetType: approval.targetType },
      'Unsupported payment approval target type'
    )
    throw new Exception('Unsupported approval target type', { status: 400 })
  }

  private async applyRejection(trx: TransactionClientContract, approval: PaymentApproval) {
    if (approval.targetType === PaymentApprovalType.WALLET_CASH_IN) {
      paymentLogger.info(
        { approvalId: approval.id, targetType: approval.targetType },
        'No database side effects for wallet cash-in rejection'
      )

      // Try to parse metadata to get user + amount for the notification
      try {
        const metadata = this.getWalletCashInMetadata(approval)
        this.notifications
          .create({
            userId: metadata.userId,
            title: 'Top-up Rejected',
            content: `Your E-Wallet top-up of ₱ ${metadata.amount.toLocaleString('en-PH', { minimumFractionDigits: 2 })} has been rejected.`,
            actionUrl: '/account/wallet',
            notificationType: 'WALLET_TOPUP_REJECTED',
          })
          .catch((err) =>
            paymentLogger.error({ err }, 'Failed to send wallet top-up rejection notification')
          )
      } catch (err) {
        paymentLogger.error(
          { err, approvalId: approval.id },
          'Could not parse metadata for wallet rejection notification'
        )
      }

      return
    }

    if (approval.targetType === PaymentApprovalType.REFUND) {
      paymentLogger.info(
        { approvalId: approval.id, targetId: approval.targetId },
        'Applying refund rejection side effects'
      )
      const refundRequest = await RefundRequest.findOrFail(approval.targetId, { client: trx })
      refundRequest.status = RefundRequestStatus.AWAITING_PAYOUT

      const reasonStr = approval.decisionNote ? `: ${approval.decisionNote}` : ''
      refundRequest.notes = `Payout rejected by manager${reasonStr}`.slice(0, 500)

      await refundRequest.useTransaction(trx).save()
      return
    }

    if (
      approval.targetType !== PaymentApprovalType.CUSTOMER_ORDER_PAYMENT &&
      approval.targetType !== PaymentApprovalType.QUOTATION_PAYMENT
    ) {
      paymentLogger.info(
        { approvalId: approval.id, targetType: approval.targetType },
        'No rejection side effects for target type'
      )
      return
    }

    paymentLogger.info(
      { approvalId: approval.id, targetType: approval.targetType },
      'Applying order payment rejection'
    )

    const order = await CustomerOrder.query({ client: trx })
      .where('id', approval.targetId)
      .forUpdate()
      .firstOrFail()

    order.isPaymentApproved = false
    await order.save()
    paymentLogger.info({ orderId: order.id }, 'Order payment marked as not approved')

    const latestStatus = await OrderStatusHistory.query({ client: trx })
      .where('order_id', order.id)
      .orderBy('created_at', 'desc')
      .first()

    if (latestStatus?.status === CustomerOrderStatus.PENDING_PAYMENT) {
      await OrderStatusHistory.create(
        {
          orderId: order.id,
          status: CustomerOrderStatus.PENDING_PAYMENT,
        },
        { client: trx }
      )
      paymentLogger.info(
        { orderId: order.id, status: CustomerOrderStatus.PENDING_PAYMENT },
        'Order status retained as PENDING_PAYMENT after rejection'
      )
    }

    // Notify customer about order payment rejection (fire-and-forget)
    if (order.userId) {
      this.notifications
        .create({
          userId: order.userId,
          title: 'Payment Rejected',
          content: `Payment for your order ${order.trackingId} has been rejected. Please review your order payment details or try another payment method.`,
          actionUrl: `/account/orders/${order.id}/details`,
          notificationType: 'ORDER_PAYMENT_REJECTED',
        })
        .catch((err) => logger.error({ err }, 'Failed to send payment rejection notification'))
    }
  }

  private getWalletCashInMetadata(approval: PaymentApproval): WalletCashInMetadata {
    const metadata = approval.metadata

    if (!metadata || typeof metadata !== 'object') {
      paymentLogger.error({ approvalId: approval.id }, 'Wallet cash-in metadata missing')
      throw new Exception('Missing wallet cash-in metadata', { status: 500 })
    }

    const record = metadata as Record<string, unknown>
    const userId = typeof record.userId === 'string' ? record.userId : undefined
    const referenceId = typeof record.referenceId === 'string' ? record.referenceId : undefined
    const amount = typeof record.amount === 'number' ? record.amount : undefined
    const paymentMethod =
      typeof record.paymentMethod === 'string' ? record.paymentMethod : undefined
    const channel = typeof record.channel === 'string' ? record.channel : undefined
    const xenditPaymentId =
      typeof record.xenditPaymentId === 'string' ? record.xenditPaymentId : undefined

    if (!userId || !referenceId || typeof amount !== 'number' || Number.isNaN(amount)) {
      paymentLogger.error({ approvalId: approval.id, metadata }, 'Wallet cash-in metadata invalid')
      throw new Exception('Invalid wallet cash-in metadata', { status: 500 })
    }

    return {
      userId,
      referenceId,
      amount,
      paymentMethod,
      channel,
      xenditPaymentId,
    }
  }
}
