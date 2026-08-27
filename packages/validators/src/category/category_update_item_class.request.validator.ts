import { z } from 'zod'
import { ItemClass } from '@pentacore/models'

export const CategoryUpdateItemClassRequestSchema = z.object({
  itemClass: z.enum(ItemClass),
})

export type CategoryUpdateItemClassRequest = z.infer<typeof CategoryUpdateItemClassRequestSchema>
