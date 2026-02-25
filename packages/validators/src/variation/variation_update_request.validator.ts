import { z } from 'zod'
import { AttributeValueSchema } from '../shared/attribute_value.js'

export const VariationUpdateRequestSchema = z.object({
  attributes: z.array(AttributeValueSchema).optional(),
  price: z.coerce.number().optional(),
  image: z.coerce.number().optional(),
  srp: z.coerce.number().optional(),
  isDefault : z.coerce.boolean().optional().default(false),
  isAvailable: z.coerce.boolean().optional().default(false),
})

export type VariationUpdateRequest = z.infer<typeof VariationUpdateRequestSchema>
