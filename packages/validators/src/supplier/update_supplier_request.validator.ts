import { z } from 'zod'
import {AddressDtoSchema} from "../address/address.validator.js";

export const UpdateSupplierRequestSchema = z.object({
    name: z.string().min(1, 'Name is required').optional(),
    email: z.email('Invalid email address').optional(),
    phoneNumber: z.string().optional(),
    address: AddressDtoSchema.optional()
})

export type UpdateSupplierRequest = z.infer<typeof UpdateSupplierRequestSchema>
