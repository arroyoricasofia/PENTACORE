import { z } from 'zod'
import { PaymentApprovalStatus } from '@pentacore/models'

export const PaymentApprovalsDecisionRequestSchema = z.object({
  decision: z.union([
    z.literal(PaymentApprovalStatus.APPROVED),
    z.literal(PaymentApprovalStatus.REJECTED),
  ]),
  note: z.string().trim().min(1).max(1000).optional(),
})

export type PaymentApprovalsDecisionRequest = z.infer<typeof PaymentApprovalsDecisionRequestSchema>


