import { z } from 'zod'

export const GuestCustomerCreateRequestSchema = z.object({

})

export type GuestCustomerCreateRequest = z.infer<typeof GuestCustomerCreateRequestSchema>