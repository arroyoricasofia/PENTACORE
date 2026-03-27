import { z } from 'zod'

export const CartItemCreateRequestSchema = z.object({
  variationId: z.coerce.number().int().positive(),
  quantity: z.coerce.number().int().positive().default(1),
})

export type CartItemCreateRequest = z.infer<typeof CartItemCreateRequestSchema>