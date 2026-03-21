import { z } from 'zod'

export const PercentageCouponRequestSchema = z.object({

})

export type PercentageCouponRequest = z.infer<typeof PercentageCouponRequestSchema>