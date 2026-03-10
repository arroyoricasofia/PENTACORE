import { z } from 'zod'

export const ProductUpdateBasicInfoRequestSchema = z.object({
  name: z.string().optional(),
  subCategoryId: z.number().int().min(1).nullable().optional(),
})

export type ProductUpdateBasicInfoRequest = z.infer<typeof ProductUpdateBasicInfoRequestSchema>
