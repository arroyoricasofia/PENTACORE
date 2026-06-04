import { z } from 'zod'
import { SupplyType } from '@pentacore/models'

export const RefundRequestConfirmReturnSchema = z.object({
  warehouseId: z.string().uuid().optional(),
  items: z
    .array(
      z.object({
        orderItemId: z.coerce.number().positive(),
        condition: z.nativeEnum(SupplyType),
      })
    )
    .min(1),
})

export type RefundRequestConfirmReturnRequest = z.infer<typeof RefundRequestConfirmReturnSchema>
