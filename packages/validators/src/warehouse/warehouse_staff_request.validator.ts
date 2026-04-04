import { z } from 'zod'

export const WarehouseStaffRequestSchema = z.object({
  id: z.string().uuid(),
  action: z.enum(['add', 'remove']),
  role: z.string().optional(),
}).array()

export type WarehouseStaffRequest = z.infer<typeof WarehouseStaffRequestSchema>
