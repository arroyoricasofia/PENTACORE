import { z } from 'zod'
import {AddressDtoSchema} from "../address/address.validator.js";

const WarehouseAddressSchema = AddressDtoSchema.extend({
    countryId: z.coerce.number().positive().optional(),
})

export const WarehouseUpdateRequestSchema = z.object({
    name: z.string().min(1, 'Name is required').optional(),
    address: WarehouseAddressSchema.optional(),
    isActive: z.boolean().optional(),
})

export type WarehouseUpdateRequest = z.infer<typeof WarehouseUpdateRequestSchema>