import { z } from 'zod'
import { AddressDtoSchema } from '../address/address.validator.js'

export const CreateSupplierRequestSchemaRaw = z
  .object({
    name: z.string().min(1, 'Name is required'),
    email: z.string().email('Invalid email address').optional().or(z.literal('')),
    phone_number: z.string().optional().or(z.literal('')),
    address: AddressDtoSchema,
  })
  .refine(
    (data) =>
      Boolean(data.email && data.email.trim() !== '') ||
      Boolean(data.phone_number && data.phone_number.trim() !== ''),
    {
      message: 'Either email address or phone number is required',
      path: ['email'],
    }
  )

export const CreateSupplierRequestSchema = CreateSupplierRequestSchemaRaw.transform((data) => ({
  name: data.name,
  email: data.email || undefined,
  phoneNumber: data.phone_number || undefined,
  address: data.address,
}))

export type CreateSupplierRequestRaw = z.input<typeof CreateSupplierRequestSchemaRaw>

export type CreateSupplierRequest = z.infer<typeof CreateSupplierRequestSchema>
