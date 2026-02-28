import { z } from 'zod'

export const VariationSetPriceRequestSchema = z.object({
    price: z.coerce.number().optional(),
    srp: z.coerce.number().optional(),
})

export type VariationSetPriceRequest = z.infer<typeof VariationSetPriceRequestSchema>
