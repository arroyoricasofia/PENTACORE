import { z } from 'zod'
import { WarehouseScope } from '@pentacore/models'

export const UpdateEmployeeRequestSchema = z.object({
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  email: z.email().optional(),
  warehouseScope: z.enum(WarehouseScope).optional(),
})

export type UpdateEmployeeRequest = z.infer<typeof UpdateEmployeeRequestSchema>
