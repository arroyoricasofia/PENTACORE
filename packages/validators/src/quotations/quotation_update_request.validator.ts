import { z } from 'zod'
import { DeliveryMethod } from '@pentacore/models'

export const QuotationUpdateRequestSchema = z.object({
  shippingAddress: z.string().optional(),
  billingAddress: z.string().optional(),
  customerEmail: z.email().optional(),
  customerPhone: z.string().optional(),
  shippingMethod: z.enum(DeliveryMethod).optional(),
})

export type QuotationUpdateRequest = z.infer<typeof QuotationUpdateRequestSchema>
