import { z } from 'zod'
import {WarehouseScope} from "@pentacore/models";

export const CreateEmployeeRequestSchema = z.discriminatedUnion('scope', [
    z.object({
        firstName: z.string(),
        lastName: z.string(),
        role: z.number(),
        scope: z.literal(WarehouseScope.ALL),
        email: z.email(),
    }),
    z.object({
        firstName: z.string(),
        lastName: z.string(),
        role: z.number(),
        scope: z.literal(WarehouseScope.SPECIFIC),
        warehouses: z.string().array(),
        email: z.email(),
    }),
])

export type CreateEmployeeRequest = z.infer<typeof CreateEmployeeRequestSchema>