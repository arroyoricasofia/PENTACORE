import { z } from 'zod'

export const WithdrawWalletRequestSchema = z.object({
  amount: z.number().positive('Withdrawal amount must be a positive number'),
})

export type WithdrawWalletRequest = z.infer<typeof WithdrawWalletRequestSchema>
