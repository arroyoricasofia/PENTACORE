import { z } from 'zod'
import { ProductType } from '@pentacore/models'

export const ProductUpdateBasicInfoRequestSchema = z.object({
  name: z.string().optional(),
  subCategoryId: z.number().int().min(1).nullable().optional(),
  type: z.nativeEnum(ProductType).optional(),
})

export type ProductUpdateBasicInfoRequest = z.infer<typeof ProductUpdateBasicInfoRequestSchema>
