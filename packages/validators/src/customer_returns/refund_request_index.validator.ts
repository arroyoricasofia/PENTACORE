import { z } from 'zod'
import { RefundRequestStatus } from '@pentacore/models'

export const RefundRequestIndexSchema = z.object({
  page: z.coerce.number().positive().default(1),
  orderId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  status: z.nativeEnum(RefundRequestStatus).optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  query: z.string().optional(),
})

export type RefundRequestIndexRequest = z.infer<typeof RefundRequestIndexSchema>
