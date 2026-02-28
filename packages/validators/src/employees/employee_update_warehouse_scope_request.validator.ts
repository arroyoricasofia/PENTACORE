import { z } from 'zod'
import {WarehouseScope} from "@pentacore/models";

export const EmployeeUpdateWarehouseScopeRequestSchema = z.discriminatedUnion('scope', [
    z.object({
        scope: z.literal(WarehouseScope.ALL),
    }),
    z.object({
        scope: z.literal(WarehouseScope.SPECIFIC),
        warehouses: z.string().array(),
    }),
])

export type EmployeeUpdateWarehouseScopeRequest = z.infer<typeof EmployeeUpdateWarehouseScopeRequestSchema>