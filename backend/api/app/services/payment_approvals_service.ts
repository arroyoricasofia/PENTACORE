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
import PaymentApprovalHistory from '#models/payment_approval_history'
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
  PaymentChannel,
  PaymentDestination,
  PaymentMethodType,
  PaymentRequestCurrency,
  RefundReason,
  RefundRequestStatus,
  SupplyType,
  UserType,
  WalletTransactionType,
  FileResourceType,
  FileType,
} from '@pentacore/models'
import RefundRequest from '#models/refund_request'
import { PaymentsService } from '#services/payments_service'
import { FilesService } from '#services/files_service'
import type {
  PaymentApprovalsDecisionRequest,
  PaymentApprovalsIndexRequest,
} from '@pentacore/validators'
import type { WalletCashInMetadata } from '../../types/payment_approvals.js'
import { toError } from '#helpers/to_error'
import { resolvePaymentMethodFromChannel } from '#helpers/resolve_payment_method'

const paymentLogger = logger.use('payments')

@inject()
export default class PaymentApprovalsService {
  constructor(
    protected fulfillment: FulfillmentService,
    protected notifications: NotificationsService,
    protected audit: AuditService,
    protected cartItems: CustomerCartItemsService,
    protected payments: PaymentsService,
    protected stocks: StocksService,
    protected filesService: FilesService
  ) {}
  async index(filters: PaymentApprovalsIndexRequest, currentUser?: User) {
    paymentLogger.info({ filters, userId: currentUser?.id }, 'PaymentApprovalsService index called')

    const isCustomer =
      currentUser &&
      (currentUser.userType === UserType.CUSTOMER ||
        currentUser.userType === UserType.GUEST_CUSTOMER)

    const query = PaymentApproval.query()
      .preload('requestedBy')
      .preload('histories', (q) => q.preload('decidedBy').orderBy('created_at', 'desc'))
      .orderByRaw(
        `CASE
          WHEN status = '${PaymentApprovalStatus.FOR_RESUBMISSION}' THEN 0
          WHEN status = '${PaymentApprovalStatus.PENDING}' THEN 1
          ELSE 2
        END`
      )
      .orderBy('created_at', 'desc')

    if (isCustomer) {
      query.where('requested_by_user_id', currentUser.id)
      query.select(
        'id',
        'target_type',
        'target_id',
        'status',
        'channel',
        'destination',
        'requested_by_user_id',
        'amount',
        'payment_method',
        'source',
        'created_at',
        'updated_at'
      )
    }

    if (filters.status) {
      query.where('status', filters.status)
    }

    if (filters.targetType) {
      query.where('target_type', filters.targetType)
    }

    if (filters.channel) {
      query.where('channel', filters.channel)
    }

    if (filters.destination) {
      query.where('destination', filters.destination)
    }

    const approvals = await query.paginate(filters.page, filters.pageSize)

    const orderIds = approvals
      .all()
      .filter(
        (a) =>
          (a.targetType === PaymentApprovalType.CUSTOMER_ORDER_PAYMENT ||
            a.targetType === PaymentApprovalType.QUOTATION_PAYMENT) &&
          a.targetId
      )
      .map((a) => a.targetId)

    if (orderIds.length > 0) {
      const orders = await CustomerOrder.query()
        .whereIn('id', orderIds)
        .select('id', 'trackingIdNumber')

      const orderMap = new Map(orders.map((o) => [o.id, o]))
      for (const approval of approvals.all()) {
        if (
          approval.targetType === PaymentApprovalType.CUSTOMER_ORDER_PAYMENT ||
          approval.targetType === PaymentApprovalType.QUOTATION_PAYMENT
        ) {
          approval.$setRelated('customerOrder', orderMap.get(approval.targetId) ?? null)
        }
      }
    }

    await Promise.all(
      approvals.all().map(async (approval) => {
        if (approval.histories) {
          await Promise.all(
            approval.histories.map((history) => this.resolveHistoryProofUrl(history, approval))
          )
        }
      })
    )

    paymentLogger.info(
      { count: approvals.length, meta: approvals.getMeta() },
      'PaymentApprovalsService index completed'
    )

    return approvals
  }

  async show(id: string, currentUser?: User) {
    paymentLogger.info({ id, userId: currentUser?.id }, 'PaymentApprovalsService show called')

    const isCustomer =
      currentUser &&
      (currentUser.userType === UserType.CUSTOMER ||
        currentUser.userType === UserType.GUEST_CUSTOMER)

    const query = PaymentApproval.query()
      .where('id', id)
      .preload('requestedBy')
      .preload('histories', (q) => q.preload('decidedBy').orderBy('created_at', 'desc'))

    if (isCustomer) {
      query.where('requested_by_user_id', currentUser.id)
      query.select(
        'id',
        'target_type',
        'target_id',
        'status',
        'channel',
        'destination',
        'requested_by_user_id',
        'amount',
        'payment_method',
        'source',
        'created_at',
        'updated_at'
      )
    }

    const approval = await query.firstOrFail()

    if (
      approval.targetType === PaymentApprovalType.CUSTOMER_ORDER_PAYMENT ||
      approval.targetType === PaymentApprovalType.QUOTATION_PAYMENT
    ) {
      const order = await CustomerOrder.query()
        .where('id', approval.targetId)
        .select('id', 'trackingIdNumber')
        .first()

      approval.$setRelated('customerOrder', order ?? null)
    }

    if (approval.histories) {
      await Promise.all(
        approval.histories.map((history) => this.resolveHistoryProofUrl(history, approval))
      )
    }

    return approval
  }

  private async resolveHistoryProofUrl(
    history: PaymentApprovalHistory,
    approval: PaymentApproval
  ): Promise<void> {
    if (history.proofUrl) {
      history.proofUrl = await this.filesService.getPresignedUrlFromPathOrUrl(history.proofUrl)
      return
    }

    const resType =
      approval.targetType === PaymentApprovalType.WALLET_CASH_IN
        ? FileResourceType.PAYMENT_APPROVAL
        : FileResourceType.CUSTOMER_ORDER

    let found = approval.targetId
      ? await this.filesService.findForResource(
          resType,
          approval.targetId,
          FileType.PAYMENT_RECEIPT
        )
      : null

    if (!found && approval.id) {
      found = await this.filesService.findForResource(
        FileResourceType.PAYMENT_APPROVAL,
        approval.id,
        FileType.PAYMENT_RECEIPT
      )
    }

    if (found) {
      history.proofUrl = await this.filesService.getUrl(found)
    }
  }

  async createForWalletCashIn(metadata: WalletCashInMetadata, actor?: User, ctx?: HttpContext) {
    paymentLogger.info(
      { referenceId: metadata.referenceId, userId: metadata.userId },
      'Creating payment approval for wallet cash-in'
    )
    const existing = await PaymentApproval.query()
      .where('target_type', PaymentApprovalType.WALLET_CASH_IN)
      .where('target_id', metadata.referenceId)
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
        channel: (metadata.channel as PaymentChannel) ?? PaymentChannel.DIRECT_BANK,
        destination: (metadata.destination as PaymentDestination) ?? PaymentDestination.BPI,
        requestedByUserId: metadata.userId,
        amount: metadata.amount,
        source: 'wallet_cash_in',
        paymentMethod: metadata.paymentMethod ?? PaymentMethodType.DIRECT_BANK,
      })

      await PaymentApprovalHistory.create({
        approvalId: approval.id,
        status: PaymentApprovalStatus.PENDING,
        proofUrl: metadata.proofUrl ?? null,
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
        return await PaymentApproval.query()
          .where('target_type', PaymentApprovalType.WALLET_CASH_IN)
          .where('target_id', metadata.referenceId)
          .firstOrFail()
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
    paymentLogger.info({ approvalId }, 'Database transaction opened for decision')

    const approval = await PaymentApproval.query({ client: trx })
      .where('id', approvalId)
      .forUpdate()
      .firstOrFail()

    await approval.load('requestedBy')
    paymentLogger.info({ approvalId }, 'Payment approval row locked for update')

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

    if (
      approval.status !== PaymentApprovalStatus.PENDING &&
      approval.status !== PaymentApprovalStatus.FOR_RESUBMISSION
    ) {
      paymentLogger.warn(
        { approvalId, status: approval.status },
        'Payment approval already decided'
      )
      throw new Exception('This request has already been decided', { status: 409 })
    }

    if (
      approval.targetType === PaymentApprovalType.WALLET_CASH_IN &&
      input.decision === PaymentApprovalStatus.APPROVED &&
      (input.amount === undefined || input.amount === null)
    ) {
      paymentLogger.warn(
        { approvalId, decidedByUserId },
        'Wallet cash-in approval missing required amount'
      )
      throw new Exception('Amount is required when approving an E-Wallet cash-in request', {
        status: 400,
      })
    }

    try {
      if (input.decision === PaymentApprovalStatus.APPROVED) {
        paymentLogger.info(
          { approvalId, targetType: approval.targetType },
          'Applying payment approval'
        )
        await this.applyApproval(trx, approval, input.amount)
      }

      if (
        input.decision === PaymentApprovalStatus.REJECTED ||
        input.decision === PaymentApprovalStatus.CANCELLED
      ) {
        paymentLogger.info(
          { approvalId, targetType: approval.targetType, decision: input.decision },
          'Applying payment rejection or cancellation'
        )
        await this.applyRejection(trx, approval, input.note)
      }

      if (input.decision === PaymentApprovalStatus.FOR_RESUBMISSION) {
        paymentLogger.info(
          { approvalId, targetType: approval.targetType },
          'Marking payment approval for resubmission'
        )

        if (
          approval.targetType === PaymentApprovalType.CUSTOMER_ORDER_PAYMENT ||
          approval.targetType === PaymentApprovalType.QUOTATION_PAYMENT
        ) {
          const order = await CustomerOrder.query({ client: trx })
            .where('id', approval.targetId)
            .forUpdate()
            .first()

          if (order) {
            await OrderStatusHistory.create(
              {
                orderId: order.id,
                status: CustomerOrderStatus.PAYMENT_RESUBMISSION,
              },
              { client: trx }
            )
            paymentLogger.info(
              { orderId: order.id, status: CustomerOrderStatus.PAYMENT_RESUBMISSION },
              'Customer order status updated to PAYMENT_RESUBMISSION'
            )
          }
        }

        if (approval.requestedByUserId) {
          const noteText = input.note ? ` Reason: ${input.note}` : ''
          this.notifications
            .create({
              userId: approval.requestedByUserId,
              title: 'Payment Proof Resubmission Requested',
              content: `Please upload a clearer proof of payment for your ${approval.targetType.toLowerCase().replace(/_/g, ' ')}.${noteText}`,
              actionUrl:
                approval.targetType === PaymentApprovalType.WALLET_CASH_IN
                  ? '/account/wallet'
                  : `/account/orders/${approval.targetId}/details`,
              notificationType: 'PAYMENT_PROOF_RESUBMISSION_REQUESTED',
            })
            .catch((err) =>
              paymentLogger.error({ err }, 'Failed to send payment resubmission notification')
            )
        }
      }

      const activeHistory = await PaymentApprovalHistory.query({ client: trx })
        .where('approval_id', approval.id)
        .whereIn('status', [PaymentApprovalStatus.PENDING, PaymentApprovalStatus.FOR_RESUBMISSION])
        .orderBy('created_at', 'desc')
        .first()

      if (activeHistory) {
        activeHistory.status = input.decision
        activeHistory.decidedByUserId = decidedByUserId
        activeHistory.decidedAt = DateTime.now()
        activeHistory.decisionNote = input.note ?? null
        await activeHistory.useTransaction(trx).save()
      } else {
        await PaymentApprovalHistory.create(
          {
            approvalId: approval.id,
            status: input.decision,
            decidedByUserId,
            decidedAt: DateTime.now(),
            decisionNote: input.note ?? null,
          },
          { client: trx }
        )
      }

      approval.status = input.decision
      await approval.useTransaction(trx).save()

      await trx.commit()

      // Reload to get decimals/relations correctly reflected
      await approval.load('requestedBy')
      await approval.load('histories', (q) => q.preload('decidedBy').orderBy('created_at', 'desc'))

      if (
        approval.targetType === PaymentApprovalType.CUSTOMER_ORDER_PAYMENT ||
        approval.targetType === PaymentApprovalType.QUOTATION_PAYMENT
      ) {
        const order = await CustomerOrder.query()
          .where('id', approval.targetId)
          .select('id', 'trackingIdNumber')
          .first()

        approval.$setRelated('customerOrder', order ?? null)
      }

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

  async applyApproval(
    trx: TransactionClientContract,
    approval: PaymentApproval,
    overrideAmount?: number | null
  ) {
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
      await order.useTransaction(trx).save()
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
        { approvalId: approval.id, targetId: approval.targetId, overrideAmount },
        'Applying wallet cash-in approval'
      )
      const referenceId = approval.targetId
      const userId = approval.requestedByUserId!
      const requestedAmount = Number(approval.amount ?? 0)
      const approvedAmount = overrideAmount ?? requestedAmount

      if (overrideAmount !== undefined && overrideAmount !== null) {
        approval.amount = approvedAmount
      }

      const existingTx = await WalletTransaction.query({ client: trx })
        .where('reference_id', referenceId)
        .first()

      if (existingTx) {
        paymentLogger.info({ referenceId }, 'Wallet top-up already applied, skipping duplicate')
        return
      }

      const profile = await CustomerProfile.query({ client: trx })
        .where('user_id', userId)
        .forUpdate()
        .firstOrFail()

      profile.walletBalance = Number(profile.walletBalance) + approvedAmount
      await profile.useTransaction(trx).save()
      paymentLogger.info(
        { userId, balance: Number(profile.walletBalance), approvedAmount },
        'Wallet balance updated'
      )

      await WalletTransaction.create(
        {
          userId,
          type: WalletTransactionType.TOPUP,
          requestedAmount,
          approvedAmount,
          balanceAfter: Number(profile.walletBalance),
          description: 'E-Wallet Top-up',
          referenceId,
        },
        { client: trx }
      )
      paymentLogger.info({ userId, referenceId }, 'Wallet top-up transaction created')

      this.notifications
        .create({
          userId,
          title: 'Top-up Approved',
          content: `Your E-Wallet top-up of ₱ ${approvedAmount.toLocaleString('en-PH', { minimumFractionDigits: 2 })} was successful.`,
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
        await refundRequest.useTransaction(trx).save()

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

  private async applyRejection(
    trx: TransactionClientContract,
    approval: PaymentApproval,
    note?: string | null
  ) {
    if (approval.targetType === PaymentApprovalType.WALLET_CASH_IN) {
      const userId = approval.requestedByUserId
      if (userId) {
        this.notifications
          .create({
            userId,
            title: 'Top-up Rejected',
            content:
              'Your E-Wallet top-up request was rejected. Please review your payment details and submit a new request.',
            actionUrl: '/account/wallet',
            notificationType: 'WALLET_TOPUP_REJECTED',
          })
          .catch((err) =>
            paymentLogger.error({ err }, 'Failed to send wallet top-up rejection notification')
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

      const reasonStr = note ? `: ${note}` : ''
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
    await order.useTransaction(trx).save()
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

  async resubmit(
    id: string,
    user: User,
    data: {
      proofUrl?: string | null
      channel?: PaymentChannel | string
      destination?: PaymentDestination | string
      amount?: number
    },
    actor?: User,
    ctx?: HttpContext
  ): Promise<PaymentApproval> {
    paymentLogger.info({ approvalId: id, userId: user.id }, 'Resubmitting payment approval proof')

    const trx = await db.transaction()

    try {
      const approval = await PaymentApproval.query({ client: trx })
        .where('id', id)
        .forUpdate()
        .firstOrFail()

      if (
        approval.status !== PaymentApprovalStatus.FOR_RESUBMISSION &&
        approval.status !== PaymentApprovalStatus.PENDING
      ) {
        throw new Error(
          `Cannot resubmit proof for payment approval ${id}: status is ${approval.status}`
        )
      }

      approval.status = PaymentApprovalStatus.PENDING
      if (data.channel) {
        approval.channel = data.channel as PaymentChannel
      }
      if (data.destination) {
        approval.destination = data.destination as PaymentDestination
      }
      if (data.amount) {
        approval.amount = data.amount
      }
      approval.paymentMethod = resolvePaymentMethodFromChannel(approval.channel)

      await approval.useTransaction(trx).save()

      await PaymentApprovalHistory.create(
        {
          approvalId: approval.id,
          status: PaymentApprovalStatus.PENDING,
          proofUrl: data.proofUrl ?? null,
        },
        { client: trx }
      )

      if (
        approval.targetType === PaymentApprovalType.CUSTOMER_ORDER_PAYMENT ||
        approval.targetType === PaymentApprovalType.QUOTATION_PAYMENT
      ) {
        const order = await CustomerOrder.query({ client: trx })
          .where('id', approval.targetId)
          .first()

        if (order) {
          order.paymentMethodType = approval.paymentMethod
          await order.useTransaction(trx).save()

          await OrderStatusHistory.create(
            {
              orderId: order.id,
              status: CustomerOrderStatus.PENDING_PAYMENT,
            },
            { client: trx }
          )
        }
      }

      await trx.commit()

      paymentLogger.info(
        { approvalId: approval.id, status: approval.status },
        'Payment approval proof resubmitted successfully'
      )

      if (actor) {
        await this.audit.log(actor, {
          event: 'payment_approval.resubmitted',
          auditableType: 'PaymentApproval',
          auditableId: approval.id,
          newValues: approval.toJSON(),
          ctx,
        })
      }

      return approval
    } catch (error) {
      await trx.rollback()
      paymentLogger.error({ approvalId: id, error }, 'Failed to resubmit payment approval proof')
      throw error
    }
  }
}
