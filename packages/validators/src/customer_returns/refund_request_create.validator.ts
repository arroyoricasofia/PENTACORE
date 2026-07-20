import { z } from 'zod'
import { RefundType } from '@pentacore/models'

export const RefundRequestCreateSchema = z.object({
  orderId: z.string().uuid(),
  refundType: z.enum(RefundType),
  reason: z.string().min(1).max(1000),
  items: z.array(z.object({
    orderItemId: z.coerce.number().positive(),
    quantity: z.coerce.number().positive(),
  })).min(1),
  refundMethod: z.enum(['wallet', 'xendit', 'manual']).optional(),
  evidenceFileIds: z.array(z.string().uuid()).max(8).optional(),
  notes: z.string().optional(),
})


export type RefundRequestCreateRequest = z.infer<typeof RefundRequestCreateSchema>
