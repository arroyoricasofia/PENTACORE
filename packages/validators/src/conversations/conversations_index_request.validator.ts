import { z } from 'zod'
import {ConversationChannel, ConversationStatus} from "@pentacore/models";

export const ConversationsIndexRequestSchema = z.object({
    channel: z.enum(ConversationChannel).optional(),
    status: z.enum(ConversationStatus).optional(),
    page: z.coerce.number().int().positive().optional().default(1),
    unreadOnly: z.coerce.boolean().optional(),
    pinnedOnly: z.coerce.boolean().optional(),
    withLatestMessage: z.coerce.boolean().optional(),
})

export type ConversationsIndexRequest = z.infer<typeof ConversationsIndexRequestSchema>