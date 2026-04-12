import { z } from 'zod'
import { DeliveryMethod, PaymentMethod } from '@pentacore/models'

export const UpdateCustomerRequestSchema = z.object({
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  contactNo: z.string().optional().nullable(),
  companyName: z.string().nullable().optional(),
  defaultDeliveryMethod: z.nativeEnum(DeliveryMethod).nullable().optional(),
  defaultPaymentMethod: z.nativeEnum(PaymentMethod).nullable().optional(),
  addressLine: z.string().optional(),
  cityMunicipality: z.string().optional(),
  province: z.string().optional(),
})

export type UpdateCustomerRequest = z.infer<typeof UpdateCustomerRequestSchema>
