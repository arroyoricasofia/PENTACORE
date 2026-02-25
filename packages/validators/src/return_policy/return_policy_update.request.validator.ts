import { z } from 'zod';

export const ReturnPolicyUpdateRequestSchema = z.object({
    name: z.string().optional().nullable(),
    content: z.string().optional().nullable(),
});

export type ReturnPolicyUpdateRequest = z.infer<typeof ReturnPolicyUpdateRequestSchema>;