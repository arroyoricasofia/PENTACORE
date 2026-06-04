import { z } from 'zod'

export const RefundRequestConfirmPayoutSchema = z.object({
  payoutMethod: z.enum(['wallet', 'xendit', 'manual']),
  payoutNote: z.string().max(500).optional(),
})

export type RefundRequestConfirmPayoutRequest = z.infer<typeof RefundRequestConfirmPayoutSchema>
