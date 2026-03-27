import { z } from 'zod'
import { ReturnPolicyCreateRequestSchema } from '../return_policy/return_policy_create.request.validator.js'

export const ProductCreateRequestSchema = z.object({
  name: z.string(),
  categoryId: z.coerce.number(),
  subCategoryId: z.coerce.number().optional(),
  returnPolicyId: z.coerce.number().positive().optional().nullable(),
  returnPolicy: ReturnPolicyCreateRequestSchema.optional().nullable(),
  variations: z.number().positive().array().array().optional(),
})

export type ProductCreateRequest = z.infer<typeof ProductCreateRequestSchema>
