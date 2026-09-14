import { z } from 'zod'
import { CustomerSocialCreateRequestSchema } from '../customer_socials/customer_social_create_request.validator.js'
import { optionalPhoneValidator } from '../shared/phone.validator.js'

export const GuestCustomerCreateRequestSchema = z.object({
  firstName: z.string(),
  lastName: z.string(),
  email: z.string().email().optional(),
  contactNo: optionalPhoneValidator.nullable(),
  companyName: z.string().optional(),
  addressLine: z.string().optional(),
  cityMunicipality: z.string().optional(),
  province: z.string().optional(),
  socials: z.array(CustomerSocialCreateRequestSchema).optional(),
})

export type GuestCustomerCreateRequest = z.infer<typeof GuestCustomerCreateRequestSchema>
