import { z } from 'zod'
import { ReturnPolicyCreateRequestSchema } from '../return_policy/return_policy_create.request.validator.js'

export const CategoryUpdateReturnPolicyRequestSchema = z
  .object({
    returnPolicyId: z.coerce.number().positive().optional().nullable(),
    returnPolicy: ReturnPolicyCreateRequestSchema.optional().nullable(),
  })
  .refine(
    (data) => {
      const hasId = data.returnPolicyId !== undefined && data.returnPolicyId !== null
      const hasPolicy = data.returnPolicy !== undefined && data.returnPolicy !== null
      return hasId !== hasPolicy // XOR: exactly one must be true
    },
    {
      message: 'You must provide either returnPolicyId OR returnPolicy, but not both or neither',
    }
  )

export type CategoryUpdateReturnPolicyRequest = z.infer<typeof CategoryUpdateReturnPolicyRequestSchema>

