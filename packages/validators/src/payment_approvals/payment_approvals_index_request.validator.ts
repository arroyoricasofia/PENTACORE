import { z } from 'zod'
import { PaymentApprovalStatus, PaymentApprovalType } from '@pentacore/models'

export const PaymentApprovalsIndexRequestSchema = z.object({
  page: z.coerce.number().positive().default(1),
  pageSize: z.coerce.number().positive().optional().default(10),
  status: z.enum(PaymentApprovalStatus).optional(),
  targetType: z.enum(PaymentApprovalType).optional(),
})


export type PaymentApprovalsIndexRequest = z.infer<typeof PaymentApprovalsIndexRequestSchema>


