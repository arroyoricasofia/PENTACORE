import { z } from 'zod'
import { DeliveryMethod, PaymentMethod } from '@pentacore/models'

export const UpdateCustomerRequestSchema = z.object({
  companyName: z.string().nullable().optional(),
  defaultDeliveryMethod: z.nativeEnum(DeliveryMethod).nullable().optional(),
  defaultPaymentMethod: z.nativeEnum(PaymentMethod).nullable().optional(),
})

export type UpdateCustomerRequest = z.infer<typeof UpdateCustomerRequestSchema>
