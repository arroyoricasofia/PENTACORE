import { z } from 'zod'
import {ProductStatus} from "@pentacore/models";

export const ProductIndexParamsRawSchema = z.object({
    page: z.coerce.number().int().min(1).optional(),
    page_size: z.coerce.number().int().min(1).max(100).optional().default(10),
    query: z.string().optional(),
    category: z.string().optional(),
    sub_category: z.string().optional(),
    except_products: z.number().array().optional(),
    status: z
      .preprocess(
        (val) => (val === undefined ? undefined : Array.isArray(val) ? val : [val]),
        z.enum([ProductStatus.AVAILABLE, ProductStatus.UNAVAILABLE, ProductStatus.FOR_REVIEW, ProductStatus.NEEDS_ATTENTION]).array().optional()
      ).optional(),
})

export const ProductIndexParamsSchema = ProductIndexParamsRawSchema.transform((data) => ({
    page: data.page,
    pageSize: data.page_size,
    query: data.query,
    category: data.category,
    subCategory: data.sub_category,
    exceptProducts: data.except_products,
    status: data.status,
    perPage: data.page_size,
}))

export type ProductIndexParamsRaw = z.input<typeof ProductIndexParamsRawSchema>

export type ProductIndexParams = z.infer<typeof ProductIndexParamsSchema>