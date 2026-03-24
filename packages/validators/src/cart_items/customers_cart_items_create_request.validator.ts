import { z } from 'zod'

export const CartItemCreateRequestSchema = z.object({

})

export type CartItemCreateRequest = z.infer<typeof CartItemCreateRequestSchema>