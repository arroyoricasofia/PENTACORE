import {
  type EWalletChannelCode,
  type OverTheCounterChannelCode,
  type VirtualAccountChannelCode,
  type DirectDebitChannelCode,
  PaymentMethodType,
  PaymentMethodReusability,
} from '@pentacore/models'
import type { TopUpWalletRequest } from '@pentacore/validators'
import { DateTime } from 'luxon'
import env from '#start/env'
import logger from '@adonisjs/core/services/logger'

export default class XenditPaymentMethodBuilder {
  private readonly frontendUrl: string

  constructor() {
    this.frontendUrl = env.get('FRONTEND_URL')
  }

  build(request: TopUpWalletRequest, customerName: string) {
    if (request.paymentMethodType === PaymentMethodType.EWALLET) {
      return this.buildEWallet(request.channelCode)
    }

    if (request.paymentMethodType === PaymentMethodType.OVER_THE_COUNTER) {
      return this.buildOverTheCounter(request.channelCode, customerName)
    }

    if (request.paymentMethodType === PaymentMethodType.VIRTUAL_ACCOUNT) {
      return this.buildVirtualAccount(
        request.channelCode as VirtualAccountChannelCode,
        customerName
      )
    }

    if (request.paymentMethodType === PaymentMethodType.DIRECT_DEBIT) {
      return this.buildDirectDebit(request.channelCode as DirectDebitChannelCode)
    }

    logger.error({ request }, 'Unsupported payment method type')
    throw new Error('Unsupported payment method type')
  }

  private buildEWallet(channelCode: EWalletChannelCode) {
    logger.info({ channelCode }, 'Building E-Wallet payment method')

    return {
      type: PaymentMethodType.EWALLET as const,
      reusability: PaymentMethodReusability.ONE_TIME_USE as const,
      ewallet: {
        channelCode,
        channelProperties: {
          successReturnUrl: `${this.frontendUrl}/account/wallet?status=success`,
          failureReturnUrl: `${this.frontendUrl}/account/wallet?status=failure`,
          cancelReturnUrl: `${this.frontendUrl}/account/wallet?status=cancel`,
        },
      },
    }
  }

  private buildOverTheCounter(channelCode: OverTheCounterChannelCode, customerName: string) {
    logger.info({ channelCode, customerName }, 'Building OTC payment method')

    return {
      type: PaymentMethodType.OVER_THE_COUNTER as const,
      reusability: PaymentMethodReusability.ONE_TIME_USE as const,
      overTheCounter: {
        channelCode,
        channelProperties: {
          customerName,
          expiresAt: DateTime.now().plus({ hours: 24 }).toISO(),
        },
      },
    }
  }

  private buildVirtualAccount(channelCode: VirtualAccountChannelCode, customerName: string) {
    logger.info({ channelCode, customerName }, 'Building Virtual Account payment method')

    return {
      type: PaymentMethodType.VIRTUAL_ACCOUNT as const,
      reusability: PaymentMethodReusability.ONE_TIME_USE as const,
      virtualAccount: {
        channelCode,
        channelProperties: {
          customerName,
        },
      },
    }
  }

  private buildDirectDebit(channelCode: DirectDebitChannelCode) {
    logger.info({ channelCode }, 'Building Direct Debit payment method')

    return {
      type: PaymentMethodType.DIRECT_DEBIT as const,
      reusability: PaymentMethodReusability.ONE_TIME_USE as const,
      directDebit: {
        channelCode,
        channelProperties: {
          successReturnUrl: `${this.frontendUrl}/account/wallet?status=success`,
          failureReturnUrl: `${this.frontendUrl}/account/wallet?status=failure`,
        },
      },
    }
  }
}
