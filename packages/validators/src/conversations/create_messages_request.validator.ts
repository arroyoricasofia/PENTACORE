import { z } from 'zod'

export const CreateMessageRequestSchema = z.object({
    body: z.string().min(1).optional(),
})
export type CreateMessageRequest = z.infer<typeof CreateMessageRequestSchema>