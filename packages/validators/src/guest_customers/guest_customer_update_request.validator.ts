import { z } from 'zod'
import { SocialPlatform } from '@pentacore/models'

export const GuestCustomerUpdateRequestSchema = z.object({
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  email: z.string().email().optional(),
  contactNo: z.string().nullable().optional(),
})

export type GuestCustomerUpdateRequest = z.infer<typeof GuestCustomerUpdateRequestSchema>
