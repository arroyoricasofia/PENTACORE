import { z } from 'zod'
import {UserType, WarehouseScope} from "@pentacore/models";

export const CreateEmployeeRequestSchema = z.discriminatedUnion('scope', [
    z.object({
        firstName: z.string(),
        lastName: z.string(),
        role: z.coerce.number(),
        scope: z.literal(WarehouseScope.ALL),
        email: z.string().email().endsWith('@gmail.com', { message: 'Only @gmail.com emails are accepted' }),
    }),
    z.object({
        firstName: z.string(),
        lastName: z.string(),
        role: z.coerce.number(),
        scope: z.literal(WarehouseScope.SPECIFIC),
        warehouses: z.uuid().array(),
        email: z.string().email().endsWith('@gmail.com', { message: 'Only @gmail.com emails are accepted' }),
    }),
])

export type CreateEmployeeRequest = z.infer<typeof CreateEmployeeRequestSchema>