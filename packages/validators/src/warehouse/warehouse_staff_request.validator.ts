import { z } from 'zod'

export const WarehouseStaffRequestSchema = z.object({
  id: z.uuid(),
  action: z.enum(['add', 'remove']),
}).array()

export type WarehouseStaffRequest = z.infer<typeof WarehouseStaffRequestSchema>
