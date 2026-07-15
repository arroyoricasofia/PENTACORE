import { z } from 'zod'

export const SalesPredictionsRequestSchema = z.object({
  skuId: z.string().optional(),
  storeId: z.string().optional(),
  from: z.coerce.date().optional(),
  fromDate: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  toDate: z.coerce.date().optional(),
}).refine(
  (data) => {
    const fromVal = data.from ?? data.fromDate
    const toVal = data.to ?? data.toDate
    if (fromVal && toVal) {
      return fromVal <= toVal
    }
    return true
  },
  {
    message: 'from date must be before or equal to to date',
  }
).transform((data) => ({
  skuId: data.skuId,
  storeId: data.storeId,
  fromDate: data.from ?? data.fromDate,
  toDate: data.to ?? data.toDate,
}))

export type SalesPredictionsRequest = z.infer<typeof SalesPredictionsRequestSchema>
