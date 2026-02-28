import { z } from 'zod'
import { AttributeValueSchema } from '../shared/attribute_value.js'

export const VariationUpdateRequestSchema = z.object({
  attributes: z.array(AttributeValueSchema).optional(),
})

export type VariationUpdateRequest = z.infer<typeof VariationUpdateRequestSchema>
