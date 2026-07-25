import { z } from 'zod'

const UpdateBaseCouponSchema = z.object({
  name: z.string().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  validityStart: z.coerce.date().optional(),
  validityEnd: z.coerce.date().optional(),
  minimumPurchaseAmount: z.number().nonnegative().optional(),
  maximumDiscount: z.number().nonnegative().nullable().optional(),
  redemptionPerUser: z.boolean().optional(),
  totalRedemptionsAllowed: z.boolean().optional(),
  totalRedemptionsLimit: z.number().int().positive().nullable().optional(),
  productIds: z.array(z.number()).nullable().optional(),
  categoryIds: z.array(z.number()).nullable().optional(),
})

export const UpdateValueCouponSchema = UpdateBaseCouponSchema.extend({
    value: z.number().positive().optional(),
    incrementRequired: z.number().nonnegative().nullable().optional(),
    incrementValue: z.number().nonnegative().nullable().optional(),
})

export const UpdatePercentageCouponSchema = UpdateBaseCouponSchema.extend({
    percentage: z.number().positive().max(1).optional(),
})

export type UpdateValueCouponRequest = z.infer<typeof UpdateValueCouponSchema>
export type UpdatePercentageCouponRequest = z.infer<typeof UpdatePercentageCouponSchema>