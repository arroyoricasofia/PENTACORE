import { z } from 'zod'
import { PaymentChannel, PaymentDestination } from '@pentacore/models'

export const TopUpWalletRequestRawSchema = z.object({
  amount: z.coerce
    .number()
    .positive('Top-up amount must be a positive number')
    .min(100, 'Minimum top-up amount is ₱100'),
  paymentChannel: z.nativeEnum(PaymentChannel).optional(),
  paymentDestination: z.nativeEnum(PaymentDestination).optional(),
  channel: z.nativeEnum(PaymentChannel).optional(),
  destination: z.nativeEnum(PaymentDestination).optional(),
})

export const TopUpWalletRequestSchema = TopUpWalletRequestRawSchema.transform((data) => {
  const channel = data.paymentChannel ?? data.channel ?? PaymentChannel.DIRECT_BANK
  const destination = data.paymentDestination ?? data.destination ?? PaymentDestination.BPI
  return {
    amount: data.amount,
    channel,
    destination,
    paymentChannel: channel,
    paymentDestination: destination,
  }
})

export type TopUpWalletRequestRaw = z.input<typeof TopUpWalletRequestRawSchema>
export type TopUpWalletRequest = z.output<typeof TopUpWalletRequestSchema>


