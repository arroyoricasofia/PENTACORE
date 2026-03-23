import { z } from 'zod'
import { CouponType } from '@pentacore/models'

const BaseCouponSchema = z.object({
    code: z.string().min(1),
    name: z.string().min(1).optional(),
    validityStart: z.coerce.date(),
    validityEnd: z.coerce.date(),
    minimumPurchaseAmount: z.number().nonnegative(),
    maximumDiscount: z.number().nonnegative().nullable().optional(),
})

const ValueCouponSchema = BaseCouponSchema.extend({
    couponType: z.literal(CouponType.VALUE),
    value: z.number().positive(),
    incrementRequired: z.number().nonnegative().nullable().optional(),
    incrementValue: z.number().nonnegative().nullable().optional(),
})

const PercentageCouponSchema = BaseCouponSchema.extend({
    couponType: z.literal(CouponType.PERCENTAGE),
    percentage: z.number().positive().max(1), // 0.0 – 1.0
})

export const CreateCouponRequestSchema = z.discriminatedUnion('couponType', [
    ValueCouponSchema,
    PercentageCouponSchema,
])

export type CreateCouponRequest = z.infer<typeof CreateCouponRequestSchema>
export type CreateValueCouponRequest = z.infer<typeof ValueCouponSchema>
export type CreatePercentageCouponRequest = z.infer<typeof PercentageCouponSchema>