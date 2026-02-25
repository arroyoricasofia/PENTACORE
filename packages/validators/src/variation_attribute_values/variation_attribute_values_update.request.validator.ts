import { z } from 'zod'



export const VariationAttributesUpdateRequestSchema = z.discriminatedUnion('action', [
  z.object({
    id: z.coerce.number(),
    action: z.enum(['update', 'add']),
    value: z.string(),
  }),
  z.object({
    id: z.coerce.number(),
    action: z.literal('delete'),
  }),
])

export type VariationAttributesUpdateRequest = z.infer<typeof VariationAttributesUpdateRequestSchema>
