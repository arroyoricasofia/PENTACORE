import { inject } from '@adonisjs/core'
import { Exception } from '@adonisjs/core/exceptions'
import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import logger from '@adonisjs/core/services/logger'
const paymentLogger = logger.use('payments')
import CustomerProfile from '#models/customer_profile'
import WalletTransaction from '#models/wallet_transaction'
import {
  PaymentRequestCurrency,
  WalletTransactionType,
  PaymentApprovalStatus,
  PaymentApprovalType,
} from '@pentacore/models'
import { PaymentsService } from '#services/payments_service'
import XenditPaymentMethodBuilder from '#services/xendit_payment_method_builder'
import { randomUUID } from 'node:crypto'
import type { TopUpWalletRequest } from '@pentacore/validators'
import PaymentApproval from '#models/payment_approval'
import AuditService from '#services/audit_service'
import type User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export default class WalletsService {
  constructor(
    protected payments: PaymentsService,
    protected paymentMethodBuilder: XenditPaymentMethodBuilder,
    protected audit: AuditService
  ) {}

  async index(userId: string, page: number = 1, pageSize: number = 20) {
    paymentLogger.info({ userId }, 'WalletsService index called')

    const profile = await CustomerProfile.query().where('userId', userId).firstOrFail()

    const rawPendingTopUps = await PaymentApproval.query()
      .where('requestedByUserId', userId)
      .where('targetType', PaymentApprovalType.WALLET_CASH_IN)
      .where('status', PaymentApprovalStatus.PENDING)
      .orderBy('createdAt', 'desc')

    const pendingTopUps = rawPendingTopUps.map((p) => ({
      id: p.id,
      amount: p.metadata?.amount ? Number(p.metadata.amount) : 0,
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

  async topUp(userId: string, customerName: string, request: TopUpWalletRequest) {
    paymentLogger.info(
      {
        userId,
        amount: request.amount,
        paymentMethodType: request.paymentMethodType,
        channelCode: request.channelCode,
      },
      'Initiating Xendit wallet top-up'
    )

    const profile = await CustomerProfile.query().where('userId', userId).firstOrFail()
    const referenceId = `topup-${randomUUID()}`

    const paymentMethod = this.paymentMethodBuilder.build(request, customerName)

    return await this.payments.createPaymentRequest({
      referenceId,
      amount: request.amount,
      customerId: profile.xenditCustomerId || undefined,
      description: `Wallet Top-up - ${userId}`,
      currency: PaymentRequestCurrency.PHP,
      paymentMethod,
      metadata: {
        userId,
        type: 'WALLET_TOPUP',
        paymentMethod: request.paymentMethodType,
        channel: request.channelCode ?? null,
      },
    })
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
          amount,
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
        amount,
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
