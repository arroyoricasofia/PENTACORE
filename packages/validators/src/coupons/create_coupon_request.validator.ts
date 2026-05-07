import { z } from 'zod'
import { CouponType } from '@pentacore/models'

const BaseCouponSchema = z.object({
    code: z.string().min(1),
    name: z.string().min(1).optional(),
    validityStart: z.coerce.date().nullable().optional(),
    validityEnd: z.coerce.date().nullable().optional(),
    minimumPurchaseAmount: z.number().nonnegative(),
    maximumDiscount: z.number().nonnegative().nullable().optional(),
    status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
    redemptionPerUser: z.boolean().default(false),
    totalRedemptionsAllowed: z.boolean().default(false),
    totalRedemptionsLimit: z.number().int().positive().nullable().optional(),
    productIds: z.array(z.number()).nullable().optional(),
    categoryIds: z.array(z.number()).nullable().optional(),
    isPrivate: z.boolean().default(false),
})

const ValueCouponSchema = BaseCouponSchema.extend({
    couponType: z.literal(CouponType.VALUE),
    value: z.number().positive(),
    incrementRequired: z.number().nonnegative().nullable().optional(),
    incrementValue: z.number().nonnegative().nullable().optional(),
})

const PercentageCouponSchema = BaseCouponSchema.extend({
    couponType: z.literal(CouponType.PERCENTAGE),
    percentage: z.number().positive().max(100), // 0.0 – 100
})

export const CreateCouponRequestSchema = z.discriminatedUnion('couponType', [
    ValueCouponSchema,
    PercentageCouponSchema,
])

export const GiveCouponRequestSchema = z.object({
    userId: z.string().uuid(),
    quantity: z.number().int().min(1).max(100),
})

export type CreateCouponRequest = z.infer<typeof CreateCouponRequestSchema>
export type CreateValueCouponRequest = z.infer<typeof ValueCouponSchema>
export type CreatePercentageCouponRequest = z.infer<typeof PercentageCouponSchema>
export type GiveCouponRequest = z.infer<typeof GiveCouponRequestSchema>