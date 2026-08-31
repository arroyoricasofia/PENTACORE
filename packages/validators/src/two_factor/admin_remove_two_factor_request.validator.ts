import { z } from 'zod'

export const adminRemoveTwoFactorSchema = z.object({
  reason: z.string().max(255).optional(),
})

export type AdminRemoveTwoFactorInput = z.infer<typeof adminRemoveTwoFactorSchema>
