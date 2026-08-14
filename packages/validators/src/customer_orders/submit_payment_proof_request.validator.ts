import { z } from 'zod'
import { PaymentChannel, PaymentDestination } from '@pentacore/models'

export const SubmitPaymentProofRequestRawSchema = z.object({
  paymentChannel: z.nativeEnum(PaymentChannel).optional(),
  paymentDestination: z.nativeEnum(PaymentDestination).optional(),
  channel: z.nativeEnum(PaymentChannel).optional(),
  destination: z.nativeEnum(PaymentDestination).optional(),
})

export const SubmitPaymentProofRequestSchema = SubmitPaymentProofRequestRawSchema.transform((data) => {
  const channel = data.paymentChannel ?? data.channel ?? PaymentChannel.DIRECT_BANK
  const destination = data.paymentDestination ?? data.destination ?? PaymentDestination.BPI
  return {
    channel,
    destination,
    paymentChannel: channel,
    paymentDestination: destination,
  }
})

export type SubmitPaymentProofRequestRaw = z.input<typeof SubmitPaymentProofRequestRawSchema>
export type SubmitPaymentProofRequest = z.output<typeof SubmitPaymentProofRequestSchema>
