import { z } from 'zod'
import {AddressDtoSchema} from "../address/address.validator.js";

export const CreateSupplierRequestSchema = z.object({
    name: z.string().min(1, 'Name is required'),
    email: z.email('Invalid email address').optional(),
    phoneNumber: z.string().optional(),
    address: AddressDtoSchema.optional()
})

export type CreateSupplierRequest = z.infer<typeof CreateSupplierRequestSchema>
