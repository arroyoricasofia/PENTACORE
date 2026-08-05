import { z } from 'zod'

export const WarehouseStaffRequestSchema = z
  .object({
    id: z.string().uuid(),
    action: z.enum(['add', 'remove']),
    role: z.string().optional(),
    durationMinutes: z.coerce.number().int().min(5).max(43_200).optional(),
    expiresAt: z.iso.datetime({ offset: true }).optional(),
    reason: z.string().trim().max(1000).optional(),
    force: z.coerce.boolean().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.action === 'remove' && (value.durationMinutes || value.expiresAt)) {
      ctx.addIssue({ code: 'custom', message: 'Remove actions cannot include an expiration' })
    }
    if (value.durationMinutes && value.expiresAt) {
      ctx.addIssue({ code: 'custom', message: 'Provide durationMinutes or expiresAt, not both' })
    }
  })
  .array()

export type WarehouseStaffRequest = z.infer<typeof WarehouseStaffRequestSchema>
