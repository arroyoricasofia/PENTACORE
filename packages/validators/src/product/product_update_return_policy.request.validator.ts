import { z } from 'zod'
import { ReturnPolicyCreateRequestSchema } from '../return_policy/return_policy_create.request.validator.js'

export const ProductUpdateReturnPolicyRequestSchema = z
  .object({
    returnPolicyId: z.coerce.number().positive().optional().nullable(),
    returnPolicy: ReturnPolicyCreateRequestSchema.optional().nullable(),
  })
  .refine(
    (data) => {
      // Explicitly providing returnPolicyId as null means clearing the return policy
      if (data.returnPolicyId === null) {
        return !data.returnPolicy
      }
      const hasId = data.returnPolicyId !== undefined
      const hasPolicy = data.returnPolicy !== undefined && data.returnPolicy !== null
      return hasId !== hasPolicy // XOR: exactly one must be true
    },
    {
      message: 'You must provide either returnPolicyId OR returnPolicy, but not both or neither',
    }
  )

export type ProductUpdateReturnPolicyRequest = z.infer<typeof ProductUpdateReturnPolicyRequestSchema>

