import type { HttpContext } from '@adonisjs/core/http'
import logger from '@adonisjs/core/services/logger'
import CustomerProfile from '#models/customer_profile'
import WalletTransaction from '#models/wallet_transaction'
import { WalletTransactionType } from '@pentacore/models'
import env from '#start/env'
import db from '@adonisjs/lucid/services/db'

export default class XenditWebhooksController {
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

      if (metadata?.type === 'WALLET_TOPUP') {
        const userId = metadata.userId
        const amount = data.amount

        // Idempotency check: Ensure we only process this webhook once
        const existingTx = await WalletTransaction.query()
          .where('referenceId', data.reference_id)
          .first()

        if (existingTx) {
          logger.info('Top-up already processed', { referenceId: data.reference_id })
          return response.ok('Already processed')
        }

        const trx = await db.transaction()

        try {
          const profile = await CustomerProfile.query({ client: trx })
            .where('userId', userId)
            .forUpdate()
            .firstOrFail()

          profile.walletBalance = Number(profile.walletBalance) + amount
          await profile.save()

          await WalletTransaction.create(
            {
              userId,
              type: WalletTransactionType.TOPUP,
              amount,
              balanceAfter: profile.walletBalance,
              description: 'Account Top-up (Xendit)',
              referenceId: data.reference_id,
            },
            { client: trx }
          )

          await trx.commit()

          logger.info('Wallet top-up successful via webhook', {
            userId,
            amount,
            newBalance: profile.walletBalance,
            referenceId: data.reference_id,
          })
        } catch (error) {
          logger.error('Failed to process wallet top-up webhook', { userId, error })
          await trx.rollback()
          // Do not throw so Xendit can optionally retry or we can debug without breaking the webhook flow
          return response.internalServerError('Processing failed')
        }
      }
    }

    return response.ok('Received')
  }
}
