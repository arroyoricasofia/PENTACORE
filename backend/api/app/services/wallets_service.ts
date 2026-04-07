import { inject } from '@adonisjs/core'
import { Exception } from '@adonisjs/core/exceptions'
import db from '@adonisjs/lucid/services/db'
import logger from '@adonisjs/core/services/logger'
import CustomerProfile from '#models/customer_profile'
import WalletTransaction from '#models/wallet_transaction'
import {
  EWalletChannelCode,
  PaymentMethodReusability,
  PaymentMethodType,
  PaymentRequestCurrency,
  WalletTransactionType,
} from '@pentacore/models'
import { PaymentsService } from '#services/payments_service'
import { randomUUID } from 'node:crypto'
import env from '#start/env'

@inject()
export default class WalletsService {
  constructor(protected payments: PaymentsService) {}

  async index(userId: string, page: number = 1, pageSize: number = 20) {
    logger.info({ userId }, 'WalletsService index called')

    const profile = await CustomerProfile.query().where('userId', userId).firstOrFail()

    const transactions = await WalletTransaction.query()
      .where('userId', userId)
      .orderBy('createdAt', 'desc')
      .paginate(page, pageSize)

    return {
      balance: Number(profile.walletBalance),
      transactions,
    }
  }

  async topUp(userId: string, amount: number, channelCode: EWalletChannelCode) {
    logger.info('Initiating Xendit wallet top-up', { userId, amount, channelCode })

    const profile = await CustomerProfile.query().where('userId', userId).firstOrFail()
    const referenceId = `topup-${randomUUID()}`

    return await this.payments.createPaymentRequest({
      referenceId,
      amount,
      customerId: profile.xenditCustomerId || undefined,
      description: `Wallet Top-up - ${userId}`,
      currency: PaymentRequestCurrency.PHP,
      paymentMethod: {
        type: PaymentMethodType.EWALLET,
        reusability: PaymentMethodReusability.ONE_TIME_USE,
        ewallet: {
          channelCode,
          channelProperties: {
            successReturnUrl: `${env.get('FRONTEND_URL')}/account/wallet?status=success`,
            failureReturnUrl: `${env.get('FRONTEND_URL')}/account/wallet?status=failure`,
            cancelReturnUrl: `${env.get('FRONTEND_URL')}/account/wallet?status=cancel`,
          },
        },
      },
      metadata: {
        userId,
        type: 'WALLET_TOPUP',
      },
    })
  }

  async withdraw(userId: string, amount: number) {
    const startedAt = Date.now()
    logger.info('Wallet withdrawal requested', { userId, amount })

    const trx = await db.transaction()

    const profile = await CustomerProfile.query({ client: trx })
      .where('userId', userId)
      .forUpdate()
      .firstOrFail()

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

      logger.info('Wallet withdrawal successful', {
        userId,
        amount,
        newBalance: profile.walletBalance,
        durationMs: Date.now() - startedAt,
      })

      return { balance: profile.walletBalance, transaction }
    } catch (error) {
      logger.error('Wallet withdrawal failed, rolling back transaction', { userId, error })
      await trx.rollback()
      throw error
    }
  }
}
