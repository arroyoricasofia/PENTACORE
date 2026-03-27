import { z } from 'zod'

const FacebookMessageSchema = z.object({
    mid: z.string(),
    text: z.string().optional(),
    attachments: z.array(z.object({
        type: z.string(),
        payload: z.object({
            url: z.string().optional(),
        }),
    })).optional(),
    is_echo: z.boolean().optional(),
})

const FacebookMessagingSchema = z.object({
    sender: z.object({ id: z.string() }),
    recipient: z.object({ id: z.string() }),
    timestamp: z.number(),
    message: FacebookMessageSchema.optional(),
})

const FacebookEntrySchema = z.object({
    id: z.string(),
    time: z.number(),
    messaging: z.array(FacebookMessagingSchema),
})

export const FacebookWebhookSchema = z.object({
    object: z.literal('page'),
    entry: z.array(FacebookEntrySchema),
})

export type FacebookWebhookPayload = z.infer<typeof FacebookWebhookSchema>
export type FacebookInboundMessage = z.infer<typeof FacebookMessagingSchema>