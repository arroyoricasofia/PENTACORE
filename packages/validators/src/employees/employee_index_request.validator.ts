import { z } from 'zod'
import {WarehouseScope} from "@pentacore/models";

export const EmployeeIndexRequestSchema = z.discriminatedUnion('scope', [
    z.object({
        role: z.number().array().optional(),
        scope: z.literal(WarehouseScope.ALL).optional(),
        page: z.number().positive().optional().default(1),
    }),
    z.object({
        role: z.number().array().optional(),
        scope: z.literal(WarehouseScope.SPECIFIC).optional(),
        warehouses: z.string().array(),
        page: z.number().positive().optional().default(1),
    }),
])

export type EmployeeIndexRequest = z.infer<typeof EmployeeIndexRequestSchema>