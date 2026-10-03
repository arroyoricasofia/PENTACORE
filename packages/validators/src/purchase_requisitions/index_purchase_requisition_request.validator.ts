import { z } from 'zod'
import { PurchaseRequisitionStatus } from '@pentacore/models'

export const PurchaseRequisitionIndexRequestSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  warehouseId: z.string().uuid().optional(),
  status: z.enum(PurchaseRequisitionStatus).optional(),
  paymentStatus: z.enum(['all', 'paid', 'unpaid']).optional(),
  query: z.string().optional(),
})

export type PurchaseRequisitionIndexRequest = z.infer<typeof PurchaseRequisitionIndexRequestSchema>
