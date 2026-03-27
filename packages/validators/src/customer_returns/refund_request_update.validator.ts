import { z } from 'zod'
import { RefundType } from '@pentacore/models'

export const RefundRequestUpdateSchema = z.object({
  reason: z.string().min(1).max(1000).optional(),
  refundType: z.nativeEnum(RefundType).optional(),
})

export type RefundRequestUpdateRequest = z.infer<typeof RefundRequestUpdateSchema>
