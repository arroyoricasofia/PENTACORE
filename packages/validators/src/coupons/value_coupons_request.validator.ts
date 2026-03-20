import { z } from 'zod'

export const ValueCouponRequestSchema = z.object({

})

export type ValueCouponRequest = z.infer<typeof ValueCouponRequestSchema>