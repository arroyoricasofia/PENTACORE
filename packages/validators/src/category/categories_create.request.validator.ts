import { z } from 'zod'
import { AttributeCreateRequestSchema } from '../variation_attribute/variation_attributes_request.validator.js'
import { ProductUnit, ItemClass } from '@pentacore/models'

export const CategoryCreateRequestSchema = z.object({
  name: z.string(),
  measurement: z.enum(ProductUnit),
  itemClass: z.enum(ItemClass),
  attributes: z.array(AttributeCreateRequestSchema).nullable().optional(),
  subCategories: z.array(z.string()).nullable().optional(),
})

export type CategoryCreateRequest = z.infer<typeof CategoryCreateRequestSchema>
