import {z} from 'zod';

export const NotificationsIndexRequestRawSchema = z.object({
    page: z.coerce.number().positive().default(1),
    page_size: z.coerce.number().positive().default(10),
    unread: z.coerce.boolean().optional().default(false),
})

export const NotificationsIndexRequestSchema = NotificationsIndexRequestRawSchema.transform((data) => ({
    page: data.page,
    pageSize: data.page_size,
    unread: data.unread,
}))

export type NotificationsIndexRequestRaw = z.input<typeof NotificationsIndexRequestRawSchema>

export type NotificationsIndexRequest = z.infer<typeof NotificationsIndexRequestSchema>;