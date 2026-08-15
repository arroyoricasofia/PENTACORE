import { z } from 'zod'

export const CategoriesIndexParamsRawSchema = z.object({
  search: z.string().optional(),
  query: z.string().optional(),
  parent_id: z.coerce.number().optional().nullable(),
  flat: z.boolean().optional(),
})

export const CategoriesIndexParamsSchema = CategoriesIndexParamsRawSchema.transform((data) => ({
  search: data.search || data.query,
  parentId: data.parent_id,
  flat: data.flat,
}))

export type CategoriesIndexParamsRaw = z.input<typeof CategoriesIndexParamsRawSchema>

export type CategoriesIndexParams = z.infer<typeof CategoriesIndexParamsSchema>
