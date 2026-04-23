import { z } from 'zod'
import {UserType, WarehouseScope} from "@pentacore/models";

export const CreateEmployeeRequestSchema = z.discriminatedUnion('scope', [
    z.object({
        firstName: z.string(),
        lastName: z.string(),
        role: z.coerce.number(),
        scope: z.literal(WarehouseScope.ALL),
        email: z.email(),
    }),
    z.object({
        firstName: z.string(),
        lastName: z.string(),
        role: z.coerce.number(),
        scope: z.literal(WarehouseScope.SPECIFIC),
        warehouses: z.uuid().array(),
        email: z.email(),
    }),
])

export type CreateEmployeeRequest = z.infer<typeof CreateEmployeeRequestSchema>