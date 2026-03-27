import { z } from 'zod';

export const RoleUpdateRequestSchema = z.object({
    name: z.string().min(1, 'Role name is required').optional(),
    permissions: z.number().int().positive().array().optional()
});

export type RoleUpdateRequest = z.infer<typeof RoleUpdateRequestSchema>;