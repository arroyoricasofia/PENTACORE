import { z } from 'zod'
import { CustomerOrderStatus } from '@pentacore/models'

export const CustomerOrderIndexRequestRawSchema = z.object({
  page: z.coerce.number().positive().default(1),
  status: z.enum(CustomerOrderStatus).optional(),
  warehouseId: z.uuid().optional(),
  getItems: z.coerce.boolean().optional().default(false),
  agentId: z.union([z.uuid(), z.literal('office')]).optional(),
  userId: z.uuid().optional(),
  search: z.string().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
}).refine(
  (data) => {
    if (data.from && data.to) {
      return data.from <= data.to
    }
    return true
  },
  {
    message: 'from date must be before or equal to to date',
  }
)

export const CustomerOrderIndexRequestSchema = CustomerOrderIndexRequestRawSchema.transform((data) => ({
  page: data.page,
  status: data.status,
  warehouseId: data.warehouseId,
  userId: data.userId,
  search: data.search,
  from: data.from,
  to: data.to,
  getItems: data.getItems ?? false,
  agentId: data.agentId,
}))

export type CustomerOrderIndexRequestRaw = z.input<typeof CustomerOrderIndexRequestRawSchema>
export type CustomerOrderIndexRequest = z.infer<typeof CustomerOrderIndexRequestSchema>
