import { z } from 'zod'
import {AddressDtoSchema} from "../address/address.validator.js";

export const WarehouseCreateRequestSchema = z.object({
    name: z.string().min(1, 'Name is required'),
    address: AddressDtoSchema,
    isActive: z.boolean().optional().default(true),
})

export type WarehouseCreateRequest = z.infer<typeof WarehouseCreateRequestSchema>