import { z } from 'zod'

export const VariationAttributesIndexResponseSchema =
    z.record(
        z.string(),
        z.array(
        z.object({
            id:  z.number(),
            value: z.string(),
    }).optional().nullable()
)).optional().nullable()

export type VariationAttributesIndexResponse = z.infer<typeof VariationAttributesIndexResponseSchema>