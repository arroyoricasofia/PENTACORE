import { z } from 'zod'
import {AddressDtoSchema} from "../address/address.validator.js";

export const WarehouseUpdateRequestSchema = z.object({
    name: z.string().min(1, 'Name is required').optional(),
    address: AddressDtoSchema.optional(),
    isActive: z.boolean().optional(),
})

export type WarehouseUpdateRequest = z.infer<typeof WarehouseUpdateRequestSchema>