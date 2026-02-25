import { z } from 'zod'
import { AttributeValueSchema } from "../shared/attribute_value.js";

export const ProductCreateRequestSchema = z.object({
  name: z.string(),
  categoryId: z.coerce.number(),
  subCategoryId: z.coerce.number().optional(),
  description: z.string(),
  thumbnailIndex: z.coerce.number().optional(),
  images: z.url().array(),
  associatedVariationId: z.coerce.number().optional(),
  variations: z.object({
    attributes: z.array(AttributeValueSchema),
    price: z.coerce.number(),
    image: z.url().optional(),
    srp: z.coerce.number().optional(),
    isDefault : z.coerce.boolean().optional().default(false),
    isAvailable: z.coerce.boolean().optional().default(false),
  }).array().optional(),
}).superRefine((data, ctx) => {
  data.variations?.forEach((v, i) => {
    if (v.image && !data.images.includes(v.image)) {
      ctx.addIssue({
        code: 'invalid_value',
        values: [i],
        message: `Variation ${i} image URL not found in images`,
        path: ['variations', i, 'image']
      })
    }
  })
})

export type ProductCreateRequest = z.infer<typeof ProductCreateRequestSchema>
