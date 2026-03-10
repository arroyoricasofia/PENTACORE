import { z } from 'zod'

export const ProductCreateRequestSchema = z.object({
  name: z.string(),
  categoryId: z.coerce.number(),
  subCategoryId: z.coerce.number().optional(),
  variations: z.number().positive().array().array().optional(),
})

export type ProductCreateRequest = z.infer<typeof ProductCreateRequestSchema>
