import { z } from 'zod'
import { PaymentApprovalStatus } from '@pentacore/models'

export const PaymentApprovalsDecisionRequestSchema = z.object({
  decision: z.union([
    z.literal(PaymentApprovalStatus.APPROVED),
    z.literal(PaymentApprovalStatus.REJECTED),
    z.literal(PaymentApprovalStatus.CANCELLED),
    z.literal(PaymentApprovalStatus.FOR_RESUBMISSION),
  ]),
  note: z.string().trim().min(1).max(1000).optional(),
  amount: z.coerce.number().positive('Amount must be a positive number').optional(),
})

export type PaymentApprovalsDecisionRequest = z.infer<typeof PaymentApprovalsDecisionRequestSchema>


