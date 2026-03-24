import { z } from 'zod'
import {ConversationPriority} from '@pentacore/models';

export const CreateConversationRequestSchema = z.object({
    customerId: z.uuid(),
    priority: z.enum(ConversationPriority).optional(),
})
export type CreateConversationRequest = z.infer<typeof CreateConversationRequestSchema>