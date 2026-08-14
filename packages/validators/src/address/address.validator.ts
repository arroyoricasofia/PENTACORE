import { z } from 'zod'

export const AddressDtoSchema = z.object({
  userId: z.string(),
  addressLine: z.string().trim(),
  province: z.string().trim().optional(),
  provinceCode: z.string().trim().optional(),
  cityMunicipality: z.string().trim().optional().default(''),
  cityMunicipalityCode: z.string().trim().optional(),
  barangay: z.string().trim().optional(),
  barangayCode: z.string().trim().optional(),
  street: z.string().trim().optional(),
  postalCode: z.string().optional(),
  countryId: z.coerce.number().positive().optional(),
})

export type AddressDto = z.infer<typeof AddressDtoSchema>