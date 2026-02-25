import { z } from 'zod'
import { AttributeValueSchema } from '../shared/attribute_value.js'
import { WarehouseVariationConfigRequestSchema } from '../shared/warehouse_variation_config.request.validator.js'

export const VariationCreateRequestSchema = z.object({
  attributes: z.array(AttributeValueSchema),
  price: z.coerce.number(),
  image: z.coerce.number().optional(),
  srp: z.coerce.number().optional(),
  isDefault : z.coerce.boolean().optional().default(false),
  isAvailable: z.coerce.boolean().optional().default(false),
})

export type VariationCreateRequest = z.infer<typeof VariationCreateRequestSchema>
