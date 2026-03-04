import { z } from 'zod'

export const ProductIndexParamsRawSchema = z.object({
    page: z.coerce.number().int().min(1).optional(),
    query: z.string().optional(),
    category: z.string().optional(),
    sub_category: z.string().optional(),
    except_products: z.number().array().optional(),
    status: z.enum(['available', 'for review', 'unavailable']).array().optional(),
})

export const ProductIndexParamsSchema = ProductIndexParamsRawSchema.transform((data) => ({
    page: data.page,
    query: data.query,
    category: data.category,
    subCategory: data.sub_category,
    exceptProducts: data.except_products,
    status: data.status,
}))

export type ProductIndexParamsRaw = z.input<typeof ProductIndexParamsRawSchema>

export type ProductIndexParams = z.infer<typeof ProductIndexParamsSchema>