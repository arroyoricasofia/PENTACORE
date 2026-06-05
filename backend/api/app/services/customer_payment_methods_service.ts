import { inject } from '@adonisjs/core'
import { Exception } from '@adonisjs/core/exceptions'
import logger from '@adonisjs/core/services/logger'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import env from '#start/env'
import User from '#models/user'
import CustomerProfile from '#models/customer_profile'
import CustomerPaymentMethod from '#models/customer_payment_method'
import xenditClient from '#services/xendit_service'
import { PaymentsService } from '#services/payments_service'
import {
  PaymentMethodReusability,
  PaymentMethodType,
  type DirectDebitChannelCode,
  type EWalletChannelCode,
} from '@pentacore/models'
import type {
  AuthCustomerPaymentMethodRequest,
  CreateCustomerPaymentMethodRequest,
} from '@pentacore/validators'
import type { PaymentMethod } from 'xendit-node/payment_method/models/index.js'

const paymentLogger = logger.use('payments')

@inject()
export default class CustomerPaymentMethodsService {
  constructor(protected payments: PaymentsService) {}

  async index(userId: string) {
    const localMethods = await CustomerPaymentMethod.query()
      .where('userId', userId)
      .whereIn('status', ['ACTIVE', 'PENDING', 'REQUIRES_ACTION'])
      .orderBy('isDefault', 'desc')
      .orderBy('createdAt', 'desc')

    const pendingMethods = localMethods.filter(
      (m) => m.status === 'PENDING' || m.status === 'REQUIRES_ACTION'
    )

    if (pendingMethods.length > 0) {
      await Promise.allSettled(
        pendingMethods.map(async (method) => {
          try {
            const result = await xenditClient.PaymentMethod.getPaymentMethodByID({
              paymentMethodId: method.xenditPaymentMethodId,
            })

            const status = result.status ?? 'PENDING'
            if (status !== method.status) {
              method.merge(
                this.toLocalAttributes(userId, method.xenditCustomerId, result, method.channelCode)
              )
              await method.save()

              if (method.status === 'ACTIVE') {
                await this.ensureDefault(method)
              }
            }
          } catch (err) {
            paymentLogger.error(
              { err, paymentMethodId: method.xenditPaymentMethodId },
              'Failed to sync payment method status from Xendit'
            )
          }
        })
      )

      // Re-query to get the latest updated statuses
      return CustomerPaymentMethod.query()
        .where('userId', userId)
        .whereIn('status', ['ACTIVE', 'PENDING', 'REQUIRES_ACTION'])
        .orderBy('isDefault', 'desc')
        .orderBy('createdAt', 'desc')
    }

    return localMethods
  }

  async create(user: User, request: CreateCustomerPaymentMethodRequest) {
    const profile = await this.ensureXenditCustomer(user)
    const xenditCustomerId = profile.xenditCustomerId!
    const referenceId = `pm-${user.id}-${Date.now()}`
    const paymentMethodData = this.buildPaymentMethodPayload(
      user,
      xenditCustomerId,
      referenceId,
      request
    )

    paymentLogger.info(
      { userId: user.id, type: request.type, channelCode: request.channelCode },
      'Creating reusable Xendit payment method'
    )

    const result = await xenditClient.PaymentMethod.createPaymentMethod({
      data: paymentMethodData as any,
    })

    const local = await CustomerPaymentMethod.updateOrCreate(
      { xenditPaymentMethodId: result.id },
      this.toLocalAttributes(user.id, xenditCustomerId, result, request.channelCode)
    )

    if (local.status === 'ACTIVE') {
      await this.ensureDefault(local)
    }

    return local
  }

  async auth(userId: string, id: number, request: AuthCustomerPaymentMethodRequest) {
    const local = await this.findOwned(userId, id)
    const result = await xenditClient.PaymentMethod.authPaymentMethod({
      paymentMethodId: local.xenditPaymentMethodId,
      data: { authCode: request.authCode },
    })

    local.merge(this.toLocalAttributes(userId, local.xenditCustomerId, result, local.channelCode))
    await local.save()

    if (local.status === 'ACTIVE') {
      await this.ensureDefault(local)
    }

    return local
  }

  async expire(userId: string, id: number) {
    const local = await this.findOwned(userId, id)

    if (local.status === 'ACTIVE') {
      await xenditClient.PaymentMethod.expirePaymentMethod({
        paymentMethodId: local.xenditPaymentMethodId,
        data: null,
      })
    }

    local.status = 'EXPIRED'
    local.isDefault = false
    await local.save()
    await this.promoteFallbackDefault(userId)
  }

  async setDefault(userId: string, id: number) {
    const local = await this.findOwned(userId, id)
    if (local.status !== 'ACTIVE') {
      throw new Exception('Only active payment methods can be set as default.', { status: 400 })
    }

    await db.transaction(async (trx) => {
      await CustomerPaymentMethod.query({ client: trx })
        .where('userId', userId)
        .update({ isDefault: false })
      local.useTransaction(trx)
      local.isDefault = true
      await local.save()
    })

    return local
  }

  async getActiveForPayment(userId: string, id: number) {
    const local = await this.findOwned(userId, id)
    if (local.status !== 'ACTIVE') {
      throw new Exception('Saved payment method is not active.', { status: 400 })
    }
    return local
  }

  async handleXenditWebhook(data: any) {
    const paymentMethodId = data?.id
    if (!paymentMethodId) return

    const local = await CustomerPaymentMethod.findBy('xenditPaymentMethodId', paymentMethodId)
    if (!local) {
      paymentLogger.info({ paymentMethodId }, 'Ignoring payment method webhook without local row')
      return
    }

    local.merge(
      this.toLocalAttributes(local.userId, local.xenditCustomerId, data, local.channelCode)
    )
    await local.save()

    if (local.status === 'ACTIVE') {
      await this.ensureDefault(local)
    } else if (local.isDefault && ['EXPIRED', 'FAILED', 'INACTIVE'].includes(local.status)) {
      local.isDefault = false
      await local.save()
      await this.promoteFallbackDefault(local.userId)
    }
  }

  private async ensureXenditCustomer(user: User) {
    const profile = await CustomerProfile.firstOrCreate({ userId: user.id }, { userId: user.id })

    if (profile.xenditCustomerId) {
      return profile
    }

    const xenditCustomer = await this.payments.createCustomer(user)
    profile.xenditCustomerId = xenditCustomer.id
    await profile.save()
    return profile
  }

  private async findOwned(userId: string, id: number) {
    return CustomerPaymentMethod.query().where('id', id).where('userId', userId).firstOrFail()
  }

  private buildPaymentMethodPayload(
    user: User,
    xenditCustomerId: string,
    referenceId: string,
    request: CreateCustomerPaymentMethodRequest
  ) {
    const frontendUrl = (env.get('FRONTEND_URL') || 'http://localhost:4200').replace(/\/$/, '')
    const returnUrls = {
      successReturnUrl: `${frontendUrl}/account/payment?status=success`,
      failureReturnUrl: `${frontendUrl}/account/payment?status=failure`,
      cancelReturnUrl: `${frontendUrl}/account/payment?status=cancel`,
    }

    const base = {
      type: request.type,
      country: 'PH',
      reusability: PaymentMethodReusability.MULTIPLE_USE,
      customerId: xenditCustomerId,
      referenceId,
      metadata: { userId: user.id },
    }

    if (request.type === PaymentMethodType.EWALLET) {
      return {
        ...base,
        ewallet: {
          channelCode: request.channelCode as EWalletChannelCode,
          channelProperties: returnUrls,
        },
      }
    }

    return {
      ...base,
      directDebit: {
        channelCode: request.channelCode as DirectDebitChannelCode,
        channelProperties: {
          successReturnUrl: returnUrls.successReturnUrl,
          failureReturnUrl: returnUrls.failureReturnUrl,
        },
      },
    }
  }

  private toLocalAttributes(
    userId: string,
    xenditCustomerId: string,
    paymentMethod: PaymentMethod,
    fallbackChannelCode: string | null
  ) {
    const rawMethod = paymentMethod as any
    const channelCode =
      paymentMethod.ewallet?.channelCode ??
      rawMethod.ewallet?.channel_code ??
      paymentMethod.directDebit?.channelCode ??
      rawMethod.directDebit?.channel_code ??
      fallbackChannelCode ??
      null
    const status = paymentMethod.status ?? 'PENDING'

    return {
      userId,
      xenditCustomerId: paymentMethod.customerId ?? rawMethod.customer_id ?? xenditCustomerId,
      xenditPaymentMethodId: paymentMethod.id,
      type: paymentMethod.type ?? PaymentMethodType.UNKNOWN_ENUM_VALUE,
      channelCode,
      status,
      displayName: this.buildDisplayName(paymentMethod.type, channelCode),
      maskedAccount:
        paymentMethod.directDebit?.bankAccount?.maskedBankAccountNumber ??
        rawMethod.direct_debit?.bank_account?.masked_bank_account_number ??
        paymentMethod.ewallet?.account?.accountDetails ??
        rawMethod.ewallet?.account?.account_details ??
        null,
      actions: paymentMethod.actions
        ? (paymentMethod.actions as unknown as Array<Record<string, unknown>>)
        : null,
      metadata: paymentMethod.metadata as Record<string, unknown> | null,
      activatedAt: status === 'ACTIVE' ? DateTime.now() : null,
    }
  }

  private buildDisplayName(type: string | undefined, channelCode: string | null) {
    if (!channelCode) {
      return type ?? 'Unknown'
    }

    const labels: Record<string, string> = {
      GCASH: 'GCash',
      PAYMAYA: 'Maya',
      GRABPAY: 'GrabPay',
      SHOPEEPAY: 'ShopeePay',
      BDO: 'BDO Direct Debit',
      BPI: 'BPI Direct Debit',
      UNIONBANK: 'UnionBank Direct Debit',
      RCBC: 'RCBC Direct Debit',
      CHINABANK: 'ChinaBank Direct Debit',
      METROBANK: 'Metrobank Direct Debit',
      LANDBANK: 'Landbank Direct Debit',
    }

    return labels[channelCode.toUpperCase()] || channelCode
  }

  private async ensureDefault(method: CustomerPaymentMethod) {
    const existingDefault = await CustomerPaymentMethod.query()
      .where('userId', method.userId)
      .where('status', 'ACTIVE')
      .where('isDefault', true)
      .whereNot('id', method.id)
      .first()

    if (!existingDefault && !method.isDefault) {
      method.isDefault = true
      await method.save()
    }
  }

  private async promoteFallbackDefault(userId: string) {
    const hasDefault = await CustomerPaymentMethod.query()
      .where('userId', userId)
      .where('status', 'ACTIVE')
      .where('isDefault', true)
      .first()

    if (hasDefault) return

    const fallback = await CustomerPaymentMethod.query()
      .where('userId', userId)
      .where('status', 'ACTIVE')
      .orderBy('createdAt', 'desc')
      .first()

    if (fallback) {
      fallback.isDefault = true
      await fallback.save()
    }
  }
}
