import { z } from 'zod'
import { AttributeCreateRequestSchema } from '../variation_attribute/variation_attributes_request.validator.js'
import {ProductUnit} from "@pentacore/models";

export const CategoryCreateRequestSchema = z.object({
  name: z.string(),
  measurement: z.enum(ProductUnit),
  attributes: AttributeCreateRequestSchema.optional().array().nullable(),
  subCategories: z.string().optional().array().nullable(),
})

export type CategoryCreateRequest = z.infer<typeof CategoryCreateRequestSchema>
