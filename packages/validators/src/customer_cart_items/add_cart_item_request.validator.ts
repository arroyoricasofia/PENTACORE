import { z } from 'zod'

export const AddCartItemsRequestSchema = z.object({
    variationId: z.coerce.number().positive(),
    quantity: z.coerce.number().positive().default(1),
})

export type AddCartItemsRequest = z.infer<typeof AddCartItemsRequestSchema>