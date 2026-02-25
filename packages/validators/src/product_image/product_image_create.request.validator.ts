import { z } from 'zod'
import { AttributeValueSchema } from '../shared/attribute_value.js'

export const ProductImageCreateRequestSchema = z.object({
  index: z.string(),
  order: z.coerce.number(),
})

export type ProductImageCreateRequest = z.infer<typeof ProductImageCreateRequestSchema>
