import { z } from 'zod'
import { EWalletChannelCode, PaymentMethodType } from '@pentacore/models'

export const TopUpWalletRequestSchema = z.object({
  amount: z.number().positive('Top-up amount must be a positive number'),
  paymentMethodType: z.enum(PaymentMethodType).default(PaymentMethodType.EWALLET),
  channelCode: z.enum(EWalletChannelCode),
})

export type TopUpWalletRequest = z.infer<typeof TopUpWalletRequestSchema>
