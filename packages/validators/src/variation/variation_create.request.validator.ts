import { z } from 'zod'
import { AttributeValueSchema } from '../shared/attribute_value.js'
import { WarehouseVariationConfigRequestSchema } from '../shared/warehouse_variation_config.request.validator.js'

export const VariationCreateRequestSchema = z.object({
  attributes: z.array(AttributeValueSchema),
})

export type VariationCreateRequest = z.infer<typeof VariationCreateRequestSchema>
