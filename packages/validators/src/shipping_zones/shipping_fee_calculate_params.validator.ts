import { z } from 'zod'
import { ItemClass } from '@pentacore/models'

export const ShippingFeeCalculateParamsSchema = z.object({
  warehouseId: z.string().uuid(),
  cityCode: z.string().min(1),
  variationIds: z.array(z.coerce.number().positive()).optional(),
  itemClass: z.enum(ItemClass).optional(),
})

export type ShippingFeeCalculateParams = z.infer<typeof ShippingFeeCalculateParamsSchema>
