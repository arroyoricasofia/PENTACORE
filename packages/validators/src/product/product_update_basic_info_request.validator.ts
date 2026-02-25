import { z } from 'zod'

export const ProductUpdateBasicInfoRequestSchema = z.object({
  name: z.string().optional(),
  description: z.string().optional(),
  subCategoryId: z.coerce.number().optional(),
})

export type ProductUpdateBasicInfoRequest = z.infer<typeof ProductUpdateBasicInfoRequestSchema>
