import { z } from 'zod'

export const UpdateStockLevelsRequestSchema = z.object({
  skuId: z.string().min(1),
  storeId: z.string().uuid(),
  criticalLevel: z.number().int().nonnegative(),
  lowStockLevel: z.number().int().nonnegative(),
  bufferStock: z.number().int().nonnegative(),
})

export type UpdateStockLevelsRequest = z.infer<typeof UpdateStockLevelsRequestSchema>
