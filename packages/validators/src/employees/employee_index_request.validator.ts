import { z } from 'zod'
import {WarehouseScope} from "@pentacore/models";

export const EmployeeIndexRequestSchema = z.union([
    z.object({
        role: z.coerce.number().array().optional(),
        scope: z.literal(WarehouseScope.ALL).optional(),
        page: z.coerce.number().positive().optional().default(1),
        search: z.string().optional(),
        status: z.string().optional(),
    }),
    z.object({
        role: z.coerce.number().array().optional(),
        scope: z.literal(WarehouseScope.SPECIFIC),
        warehouses: z.string().array().optional(),
        page: z.coerce.number().positive().optional().default(1),
        search: z.string().optional(),
        status: z.string().optional(),
    }),
])

export type EmployeeIndexRequest = z.infer<typeof EmployeeIndexRequestSchema>