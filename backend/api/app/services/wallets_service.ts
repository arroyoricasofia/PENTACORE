import { inject } from '@adonisjs/core'
import { Exception } from '@adonisjs/core/exceptions'
import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import logger from '@adonisjs/core/services/logger'
const paymentLogger = logger.use('payments')
import CustomerProfile from '#models/customer_profile'
import WalletTransaction from '#models/wallet_transaction'
import {
  WalletTransactionType,
  PaymentApprovalStatus,
  PaymentApprovalType,
  PaymentChannel,
  PaymentDestination,
} from '@pentacore/models'
import { PaymentsService } from '#services/payments_service'
import { randomUUID } from 'node:crypto'
import PaymentApproval from '#models/payment_approval'
import AuditService from '#services/audit_service'
import User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import PaymentApprovalsService from '#services/payment_approvals_service'

import { resolvePaymentMethodFromChannel } from '#helpers/resolve_payment_method'

@inject()
export default class WalletsService {
  constructor(
    protected payments: PaymentsService,
    protected audit: AuditService,
    protected paymentApprovals: PaymentApprovalsService
  ) {}

  async index(userId: string, page: number = 1, pageSize: number = 20) {
    paymentLogger.info({ userId }, 'WalletsService index called')

    const profile = await CustomerProfile.query().where('userId', userId).firstOrFail()

    const rawPendingTopUps = await PaymentApproval.query()
      .where('requestedByUserId', userId)
      .where('targetType', PaymentApprovalType.WALLET_CASH_IN)
      .whereIn('status', [
        PaymentApprovalStatus.PENDING,
        PaymentApprovalStatus.FOR_RESUBMISSION,
        PaymentApprovalStatus.REJECTED,
      ])
      .orderBy('createdAt', 'desc')

    const pendingTopUps = rawPendingTopUps.map((p) => ({
      id: p.id,
      amount: Number(p.amount || 0),
      status: p.status,
      createdAt: p.createdAt ? p.createdAt.toISO() : new Date().toISOString(),
    }))

    const transactions = await WalletTransaction.query()
      .where('userId', userId)
      .orderBy('createdAt', 'desc')
      .paginate(page, pageSize)

    return {
      balance: Number(profile.walletBalance),
      pendingTopUps,
      transactions,
    }
  }

  async topUp(
    userId: string,
    _customerName: string,
    amount: number,
    proofUrl: string | null = null,
    channel?: PaymentChannel,
    destination?: PaymentDestination,
    customReferenceId?: string
  ) {
    paymentLogger.info(
      { userId, amount, proofUrl, channel, destination },
      'Initiating manual wallet top-up'
    )
    const referenceId = customReferenceId || `topup-${randomUUID()}`

    const approval = await this.paymentApprovals.createForWalletCashIn({
      userId,
      amount,
      referenceId,
      proofUrl,
      channel,
      destination,
      paymentMethod: resolvePaymentMethodFromChannel(channel),
    })

    return { referenceId, amount, approvalId: approval.id, status: 'PENDING_APPROVAL' }
  }

  async withdraw(userId: string, amount: number, actor?: User, ctx?: HttpContext) {
    const startedAt = Date.now()
    paymentLogger.info({ userId, amount }, 'Wallet withdrawal requested')

    const trx = await db.transaction()

    const profile = await CustomerProfile.query({ client: trx })
      .where('userId', userId)
      .forUpdate()
      .firstOrFail()

    const oldValues = profile.toJSON()

    if (Number(profile.walletBalance) < amount) {
      throw new Exception('Insufficient wallet balance for withdrawal', { status: 400 })
    }

    try {
      profile.walletBalance = Number(profile.walletBalance) - amount
      await profile.save()

      const transaction = await WalletTransaction.create(
        {
          userId,
          type: WalletTransactionType.WITHDRAWAL,
          requestedAmount: amount,
          approvedAmount: amount,
          balanceAfter: profile.walletBalance,
          description: 'Account Withdrawal',
        },
        { client: trx }
      )

      await trx.commit()

      paymentLogger.info(
        {
          userId,
          amount,
          newBalance: profile.walletBalance,
          durationMs: Date.now() - startedAt,
        },
        'Wallet withdrawal successful'
      )

      if (actor) {
        await this.audit.log(actor, {
          event: 'wallet.withdrawn',
          auditableType: 'CustomerProfile',
          auditableId: profile.id.toString(),
          oldValues,
          newValues: profile.toJSON(),
          ctx,
        })
      }

      return { balance: profile.walletBalance, transaction }
    } catch (error) {
      paymentLogger.error({ userId, error }, 'Wallet withdrawal failed, rolling back transaction')
      await trx.rollback()
      throw error
    }
  }

  async credit(
    userId: string,
    amount: number,
    description: string,
    referenceId: string,
    trx?: TransactionClientContract,
    actor?: User,
    ctx?: HttpContext
  ) {
    paymentLogger.info({ userId, amount, referenceId }, 'WalletsService credit called')

    const query = trx ? CustomerProfile.query({ client: trx }) : CustomerProfile.query()
    const profile = await query.where('userId', userId).forUpdate().firstOrFail()
    const oldValues = profile.toJSON()

    profile.walletBalance = Number(profile.walletBalance) + amount
    await (trx ? profile.useTransaction(trx).save() : profile.save())

    const txQuery = trx ? { client: trx } : {}
    await WalletTransaction.create(
      {
        userId,
        type: WalletTransactionType.REFUND,
        requestedAmount: amount,
        approvedAmount: amount,
        balanceAfter: profile.walletBalance,
        description,
        referenceId,
      },
      txQuery
    )

    paymentLogger.info(
      {
        userId,
        amount,
        newBalance: profile.walletBalance,
      },
      'WalletsService credit successful'
    )

    if (actor) {
      await this.audit.log(actor, {
        event: 'wallet.credited',
        auditableType: 'CustomerProfile',
        auditableId: profile.id.toString(),
        oldValues,
        newValues: profile.toJSON(),
        ctx,
      })
    }

    return { balance: profile.walletBalance }
  }
}
