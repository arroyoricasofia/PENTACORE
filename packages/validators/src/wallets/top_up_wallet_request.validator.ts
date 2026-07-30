import { z } from 'zod'

export const TopUpWalletRequestSchema = z.object({
  amount: z.coerce
    .number()
    .positive('Top-up amount must be a positive number')
    .min(100, 'Minimum top-up amount is ₱100'),
})

export type TopUpWalletRequest = z.infer<typeof TopUpWalletRequestSchema>


