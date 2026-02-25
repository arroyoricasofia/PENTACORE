import { z } from 'zod'

export const AddressDtoSchema = z.object({
  addressLine: z.string(),
  country: z.coerce.number(),
  city: z.coerce.number(),
  province: z.coerce.number(),
})

export type AddressDto = z.infer<typeof AddressDtoSchema>
