import { z } from 'zod'
import { SupplyType } from '@pentacore/models'

export const RefundRequestConfirmReturnSchema = z.object({
  warehouseId: z.uuid().optional(),
  items: z
    .array(
      z.object({
        orderItemId: z.coerce.number().positive(),
        condition: z.enum(SupplyType),
      })
    )
    .min(1),
  attachmentIds: z.uuid().array().optional(),
})

export type RefundRequestConfirmReturnRequest = z.infer<typeof RefundRequestConfirmReturnSchema>
