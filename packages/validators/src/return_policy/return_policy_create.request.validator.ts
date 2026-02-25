import { z } from 'zod';

export const ReturnPolicyCreateRequestSchema = z.object({
    name: z.string().min(1, 'Return policy name is required'),
    content: z.string().min(1, 'Return policy content is required'),
});

export type ReturnPolicyCreateRequest = z.infer<typeof ReturnPolicyCreateRequestSchema>;