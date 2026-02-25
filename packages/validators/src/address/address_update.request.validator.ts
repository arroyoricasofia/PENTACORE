import { z } from 'zod'

export const AddressUpdateRequestSchema = z.object({
    addressLine: z.string().optional().nullable(),
    country: z.coerce.number().optional().nullable(),
    city: z.coerce.number().optional().nullable(),
    province: z.coerce.number().optional().nullable(),
})

export type AddressUpdateRequest = z.infer<typeof AddressUpdateRequestSchema>
