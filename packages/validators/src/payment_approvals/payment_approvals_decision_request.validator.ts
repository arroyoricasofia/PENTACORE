import { z } from 'zod'
import { PaymentApprovalStatus } from '@pentacore/models'

export const PaymentApprovalsDecisionRequestSchema = z.object({
  decision: z.union([
    z.literal(PaymentApprovalStatus.APPROVED),
    z.literal(PaymentApprovalStatus.REJECTED),
    z.literal(PaymentApprovalStatus.CANCELLED),
    z.literal(PaymentApprovalStatus.FOR_RESUBMISSION),
  ]),
  note: z.string().trim().max(1000).nullish(),
  amount: z.coerce.number().positive('Amount must be greater than 0').nullish(),
})

export type PaymentApprovalsDecisionRequest = z.infer<typeof PaymentApprovalsDecisionRequestSchema>


