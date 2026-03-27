import { z } from 'zod';

export const RoleCreateRequestSchema = z.object({
    name: z.string().min(1, 'Role name is required'),
    permissions: z.number().int().positive().array()
});

export type RoleCreateRequest = z.infer<typeof RoleCreateRequestSchema>;