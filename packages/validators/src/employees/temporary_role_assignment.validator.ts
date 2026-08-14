import { z } from 'zod'

const expirationShape = {
  roleId: z.coerce.number().int().positive(),
  reason: z.string().trim().max(1000).optional(),
}

export const TemporaryRoleAssignmentRequestSchema = z
  .object({
    ...expirationShape,
    durationMinutes: z.coerce.number().int().min(5).max(43_200).optional(),
    expiresAt: z.iso.datetime({ offset: true }).optional(),
  })
  .refine((value) => Boolean(value.durationMinutes) !== Boolean(value.expiresAt), {
    message: 'Provide exactly one of durationMinutes or expiresAt',
  })

export const TemporaryRoleAssignmentUpdateSchema = z
  .object({
    durationMinutes: z.coerce.number().int().min(5).max(43_200).optional(),
    expiresAt: z.iso.datetime({ offset: true }).optional(),
    reason: z.string().trim().max(1000).optional(),
  })
  .refine((value) => Boolean(value.durationMinutes) !== Boolean(value.expiresAt), {
    message: 'Provide exactly one of durationMinutes or expiresAt',
  })

export const TemporaryRoleRevocationSchema = z.object({
  reason: z.string().trim().max(1000).optional(),
})

export type TemporaryRoleAssignmentRequest = z.infer<typeof TemporaryRoleAssignmentRequestSchema>
export type TemporaryRoleAssignmentUpdate = z.infer<typeof TemporaryRoleAssignmentUpdateSchema>
export type TemporaryRoleRevocation = z.infer<typeof TemporaryRoleRevocationSchema>
