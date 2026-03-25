import { z } from 'zod'
import { RefundType } from '@pentacore/models'

export const RefundRequestCreateSchema = z.object({
  orderId: z.string().uuid(),
  refundType: z.nativeEnum(RefundType),
  reason: z.string().min(1).max(1000),
  items: z.array(z.object({
    variationId: z.coerce.number().positive(),
    quantity: z.coerce.number().positive(),
  })).min(1),
})

export type RefundRequestCreateRequest = z.infer<typeof RefundRequestCreateSchema>
