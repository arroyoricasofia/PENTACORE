import { z } from 'zod'

export const RefundRequestItemCreateSchema = z.object({
  variationId: z.coerce.number().positive(),
  quantity: z.coerce.number().positive(),
})

export type RefundRequestItemCreateRequest = z.infer<typeof RefundRequestItemCreateSchema>

export const RefundRequestItemUpdateSchema = z.object({
  quantity: z.coerce.number().positive().optional(),
})

export type RefundRequestItemUpdateRequest = z.infer<typeof RefundRequestItemUpdateSchema>

export const RefundRequestItemParamsSchema = z.object({
  refund_request_id: z.coerce.number().positive(),
  id: z.coerce.number().positive().optional(),
})
