import { z } from 'zod'

export const VariationUpdateRequestSchema = z.object({
  attributes: z.number().positive().array(),
})

export type VariationUpdateRequest = z.infer<typeof VariationUpdateRequestSchema>
