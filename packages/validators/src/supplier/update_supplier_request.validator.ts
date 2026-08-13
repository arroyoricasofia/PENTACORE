import { z } from 'zod'
import {AddressDtoSchema} from "../address/address.validator.js";
import {PurchaseOrderType} from "@pentacore/models";

export const UpdateSupplierRequestSchemaRaw = z.object({
    name: z.string().min(1, 'Name is required').optional(),
    email: z.email('Invalid email address').optional(),
    phone_number: z.string().optional(),
    type: z.enum(PurchaseOrderType).optional(),
    address: AddressDtoSchema.optional()
})

export const UpdateSupplierRequestSchema = UpdateSupplierRequestSchemaRaw.transform((data) => ({
    name: data.name,
    email: data.email,
    phoneNumber: data.phone_number,
    type: data.type,
    address: data.address
}))

export type UpdateSupplierRequestRaw = z.input<typeof UpdateSupplierRequestSchemaRaw>

export type UpdateSupplierRequest = z.infer<typeof UpdateSupplierRequestSchema>
