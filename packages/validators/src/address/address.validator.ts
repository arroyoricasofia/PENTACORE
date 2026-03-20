import { z } from 'zod'

export const AddressDtoSchema = z.object({
  userId: z.string(),
  cityMunicipality: z.string().trim(),
  province: z.string().trim(),
  barangay: z.string().trim().nullable(),
  street: z.string().trim().optional(),
  postalCode: z.string(),
  countryId: z.coerce.number().positive(),
})

export type AddressDto = z.infer<typeof AddressDtoSchema>