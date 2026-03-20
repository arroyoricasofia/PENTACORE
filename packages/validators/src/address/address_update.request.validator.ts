import { z } from 'zod'

export const AddressUpdateRequestSchema = z.object({
    addressLine: z.string().optional().nullable(),
    province: z.string().trim().optional(),
    provinceCode: z.string().trim().optional(),
    cityMunicipality: z.string().trim().optional(),
    cityMunicipalityCode: z.string().trim().optional(),
    barangay: z.string().trim().optional(),
    barangayCode: z.string().trim().optional(),
    street: z.string().trim().optional(),
    postalCode: z.string().optional(),
    countryId: z.coerce.number().positive().optional(),
})

export type AddressUpdateRequest = z.infer<typeof AddressUpdateRequestSchema>
