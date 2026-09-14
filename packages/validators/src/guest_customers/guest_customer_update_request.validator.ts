import { z } from 'zod'
import { SocialPlatform } from '@pentacore/models'
import { optionalPhoneValidator } from '../shared/phone.validator.js'

export const GuestCustomerUpdateRequestSchema = z.object({
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  email: z.string().email().optional(),
  contactNo: optionalPhoneValidator.nullable(),
})

export type GuestCustomerUpdateRequest = z.infer<typeof GuestCustomerUpdateRequestSchema>
