import { z } from 'zod'

export const VariationSetPriceRequestSchema = z.object({
    srp: z.coerce.number().optional(),
})

export type VariationSetPriceRequest = z.infer<typeof VariationSetPriceRequestSchema>
