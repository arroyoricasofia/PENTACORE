import { z } from 'zod'

export const WarehouseShowParamsSchema = z.object({
  includeAllScope: z.coerce.boolean().optional().default(false),
})

export type WarehouseShowParams = z.infer<typeof WarehouseShowParamsSchema>
