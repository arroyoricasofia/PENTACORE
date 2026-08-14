import { z } from 'zod'
import { WarehouseScope } from '@pentacore/models'

export const EmployeeIndexNamesRequestRawSchema = z.object({
  scope: z.enum(WarehouseScope).optional(),
  specific_warehouse_only: z.coerce.boolean().optional(),
  specificWarehouseOnly: z.coerce.boolean().optional(),
})

export const EmployeeIndexNamesRequestSchema = EmployeeIndexNamesRequestRawSchema.transform((data) => {
  return {
    scope: data.scope,
    specificWarehouseOnly: data.specificWarehouseOnly ?? data.specific_warehouse_only ?? false,
  }
})

export type EmployeeIndexNamesRequestRaw = z.input<typeof EmployeeIndexNamesRequestRawSchema>
export type EmployeeIndexNamesRequest = z.output<typeof EmployeeIndexNamesRequestSchema>
