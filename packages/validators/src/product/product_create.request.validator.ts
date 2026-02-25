import { z } from 'zod'
import { ProductImageCreateRequestSchema } from '../product_image/product_image_create.request.validator.js'
import { VariationCreateRequestSchema } from '../variation/variation_create.request.validator.js'

export const ProductCreateRequestSchema = z.object({
  name: z.string(),
  categoryId: z.coerce.number(),
  subCategoryId: z.coerce.number().optional(),
  description: z.string(),
  variations: VariationCreateRequestSchema.array(),
  thumbnailIndex: z.coerce.number().optional(),
  imageConfigs: ProductImageCreateRequestSchema.array(),
  associatedVariationId: z.coerce.number().optional(),
})

export type ProductCreateRequest = z.infer<typeof ProductCreateRequestSchema>
