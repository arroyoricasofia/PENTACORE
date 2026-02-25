import { z } from 'zod'

export const CategoriesIndexParamsSchema = z.object({
  search: z.string().optional(),
  parent_id: z.coerce.number().optional().nullable(),
  flat: z.boolean().optional(),
}).transform((data) => ({
  search: data.search,
  parentId: data.parent_id,
  flat: data.flat,
}))

export type CategoriesIndexParams = z.infer<typeof CategoriesIndexParamsSchema>
