import { z } from 'zod'
import {AddressDtoSchema} from "../address/address.validator.js";

const WarehouseAddressSchema = AddressDtoSchema.extend({
    countryId: z.coerce.number().positive().optional(),
})

export const WarehouseCreateRequestSchema = z.object({
    name: z.string().min(1, 'Name is required'),
    address: WarehouseAddressSchema,
    isActive: z.boolean().optional().default(true),
})

export type WarehouseCreateRequest = z.infer<typeof WarehouseCreateRequestSchema>