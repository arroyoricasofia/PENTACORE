import { z } from 'zod'

export const AddressDtoSchema = z.object({
  addressLine: z.string(),
  city: z.string(),
  province: z.string().optional(),
  barangay:z.string().optional(),
  street: z.string().optional(),
  postalCode: z.coerce.number()
})

export type AddressDto = z.infer<typeof AddressDtoSchema>
