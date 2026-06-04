import { z } from 'zod'
import {
  EWalletChannelCode,
  OverTheCounterChannelCode,
  PaymentMethodType,
} from '@pentacore/models'

const BaseTopUpSchema = z.object({
  amount: z.number().positive('Top-up amount must be a positive number'),
})

const EWalletTopUpSchema = BaseTopUpSchema.extend({
  paymentMethodType: z.literal(PaymentMethodType.EWALLET),
  channelCode: z.enum(EWalletChannelCode),
})

const OTCTopUpSchema = BaseTopUpSchema.extend({
  paymentMethodType: z.literal(PaymentMethodType.OVER_THE_COUNTER),
  channelCode: z.enum(OverTheCounterChannelCode),
})

const VirtualAccountTopUpSchema = BaseTopUpSchema.extend({
  paymentMethodType: z.literal(PaymentMethodType.VIRTUAL_ACCOUNT),
  channelCode: z.string().min(1),
})

const DirectDebitTopUpSchema = BaseTopUpSchema.extend({
  paymentMethodType: z.literal(PaymentMethodType.DIRECT_DEBIT),
  channelCode: z.string().min(1),
})

const QRCodeTopUpSchema = BaseTopUpSchema.extend({
  paymentMethodType: z.literal(PaymentMethodType.QR_CODE),
  channelCode: z.string().min(1),
})

const CardTopUpSchema = BaseTopUpSchema.extend({
  paymentMethodType: z.literal(PaymentMethodType.CARD),
  channelCode: z.string().optional(),
})

const SavedMethodTopUpSchema = BaseTopUpSchema.extend({
  customerPaymentMethodId: z.number().positive('customerPaymentMethodId must be a positive number'),
})

export const TopUpWalletRequestSchema = z.union([
  SavedMethodTopUpSchema,
  z.preprocess(
    (val: any) => {
      if (val && typeof val === 'object' && !val.paymentMethodType && !val.customerPaymentMethodId) {
        return { ...val, paymentMethodType: PaymentMethodType.EWALLET }
      }
      return val
    },
    z.discriminatedUnion('paymentMethodType', [
      EWalletTopUpSchema,
      OTCTopUpSchema,
      VirtualAccountTopUpSchema,
      DirectDebitTopUpSchema,
      QRCodeTopUpSchema,
      CardTopUpSchema,
    ])
  ),
])

export type TopUpWalletRequest = z.infer<typeof TopUpWalletRequestSchema>

