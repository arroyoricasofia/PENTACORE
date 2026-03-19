import { z } from 'zod'
import {AddressDtoSchema} from "../address/address.validator.js";

export const CreateSupplierRequestSchemaRaw = z.object({
    name: z.string().min(1, 'Name is required'),
    email: z.email('Invalid email address').optional(),
    phone_number: z.string().optional(),
    address: AddressDtoSchema.optional()
})

export const CreateSupplierRequestSchema = CreateSupplierRequestSchemaRaw.transform((data) => ({
    name: data.name,
    email: data.email,
    phoneNumber: data.phone_number,
    address: data.address
}))

export type CreateSupplierRequestRaw = z.input<typeof CreateSupplierRequestSchemaRaw>

export type CreateSupplierRequest = z.infer<typeof CreateSupplierRequestSchema>
