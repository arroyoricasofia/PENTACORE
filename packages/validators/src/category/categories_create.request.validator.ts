import { z } from 'zod'
import { AttributeCreateRequestSchema } from '../variation_attribute/variation_attributes_request.validator.js'
import {ProductUnit} from "@pentacore/models";

export const CategoryCreateRequestSchema = z.object({
  name: z.string(),
  measurement: z.nativeEnum(ProductUnit),
  attributes: z.array(AttributeCreateRequestSchema).nullable().optional(),
  subCategories: z.array(z.string()).nullable().optional(),
})

export type CategoryCreateRequest = z.infer<typeof CategoryCreateRequestSchema>
