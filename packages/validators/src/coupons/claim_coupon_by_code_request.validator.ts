import { z } from 'zod'

export const ClaimCouponByCodeRequestSchema = z.object({
  code: z
    .string()
    .min(1, 'Coupon code cannot be empty')
    .trim(),
})

export type ClaimCouponByCodeRequest = z.infer<typeof ClaimCouponByCodeRequestSchema>
