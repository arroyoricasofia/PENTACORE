import { z } from 'zod'

export const AssignConversationRequestSchema = z.object({
    agentId: z.uuid(),
})
export type AssignConversationRequest = z.infer<typeof AssignConversationRequestSchema>