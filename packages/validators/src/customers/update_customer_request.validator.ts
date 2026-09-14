import { z } from 'zod'
import { DeliveryMethod, PaymentMethod } from '@pentacore/models'
import { optionalPhoneValidator } from '../shared/phone.validator.js'

export const UpdateCustomerRequestSchema = z.object({
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  contactNo: optionalPhoneValidator.nullable(),
  companyName: z.string().nullable().optional(),
  defaultDeliveryMethod: z.enum(DeliveryMethod).nullable().optional(),
  defaultPaymentMethod: z.enum(PaymentMethod).nullable().optional(),
  addressLine: z.string().optional(),
  cityMunicipality: z.string().optional(),
  province: z.string().optional(),
})

export type UpdateCustomerRequest = z.infer<typeof UpdateCustomerRequestSchema>
