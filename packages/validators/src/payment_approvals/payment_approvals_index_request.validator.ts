import { z } from 'zod'
import {PaymentApprovalStatus, PaymentApprovalType, PaymentChannel, PaymentDestination} from '@pentacore/models'

export const PaymentApprovalsIndexRequestSchema = z.object({
  page: z.coerce.number().positive().default(1),
  pageSize: z.coerce.number().positive().optional().default(10),
  status: z.enum(PaymentApprovalStatus).optional(),
  targetType: z.enum(PaymentApprovalType).optional(),
  channel: z.enum(PaymentChannel).optional(),
  destination: z.enum(PaymentDestination).optional(),
})


export type PaymentApprovalsIndexRequest = z.infer<typeof PaymentApprovalsIndexRequestSchema>


