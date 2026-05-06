import { z } from 'zod'

export const ProductUpdateIncrementRequestSchema = z.object({
  increment: z.coerce.number().int().positive(),
  applyToCategoryAndProducts: z.boolean().optional().default(false),
})

export type ProductUpdateIncrementRequest = z.infer<typeof ProductUpdateIncrementRequestSchema>
