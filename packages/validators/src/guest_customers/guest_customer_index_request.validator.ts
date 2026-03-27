import { z } from 'zod'

export const GuestCustomerIndexRequestSchema = z.object({
  query: z.string().optional(),
  page: z.coerce.number().min(1).optional().default(1),
  pageSize: z.coerce.number().min(1).max(200).optional().default(50),
})

export type GuestCustomerIndexRequest = z.infer<typeof GuestCustomerIndexRequestSchema>
