import { z } from 'zod'
import { RefundReason, PaymentRequestCurrency } from "@pentacore/models";

export const CreateRefundRequestSchema = z.object({
  paymentRequestId: z.string().min(1),
  referenceId: z.string().min(1),
  amount: z.number().positive(),
  reason: z.enum(RefundReason).optional(),
  currency: z.enum(PaymentRequestCurrency).default(PaymentRequestCurrency.PHP),
  metadata: z.record(z.string(), z.unknown()).optional(),
})

export type CreateRefundRequest = z.infer<typeof CreateRefundRequestSchema>
