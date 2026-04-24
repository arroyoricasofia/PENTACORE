import { z } from 'zod'

export const IndexPageRequestSchema = z.object({
    page: z.coerce.number().positive().optional().default(1),
    page_size: z.coerce.number().positive().optional().default(20),
}).transform((data) => ({
    page: data.page,
    pageSize: data.page_size
}))

export type IndexPageRequest = z.infer<typeof IndexPageRequestSchema>
