import { z } from 'zod'
import { AttributeValueSchema } from "../shared/attribute_value.js";

export const ProductCreateRequestSchema = z.object({
  name: z.string(),
  category_id: z.coerce.number(),
  subCategoryId: z.coerce.number().optional(),
  description: z.string(),
  variations: z.object({
    attributes: z.array(AttributeValueSchema),
  }).array().optional(),
}).transform((data) => ({
  name: data.name,
  categoryId: data.category_id,
  subCategoryId: data.subCategoryId,
  description: data.description,
  variations: data.variations
}))

export type ProductCreateRequest = z.infer<typeof ProductCreateRequestSchema>
