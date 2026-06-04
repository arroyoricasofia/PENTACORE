import { z } from 'zod'
import { DirectDebitChannelCode, EWalletChannelCode, PaymentMethodType } from '@pentacore/models'

export const CreateCustomerPaymentMethodSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal(PaymentMethodType.EWALLET),
    channelCode: z.enum(EWalletChannelCode),
  }),
  z.object({
    type: z.literal(PaymentMethodType.DIRECT_DEBIT),
    channelCode: z.enum(DirectDebitChannelCode),
  }),
])

export const AuthCustomerPaymentMethodSchema = z.object({
  authCode: z.string().min(1),
})

export type CreateCustomerPaymentMethodRequest = z.infer<
  typeof CreateCustomerPaymentMethodSchema
>
export type AuthCustomerPaymentMethodRequest = z.infer<typeof AuthCustomerPaymentMethodSchema>
