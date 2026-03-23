import { z } from 'zod'

export const PageRequestSchema = z.object({
    query: z.string().optional(),
    page: z.coerce.number().positive().optional().default(1),
    page_size: z.coerce.number().positive().optional().default(20),
}).transform((data) => ({
    query: data.query,
    page: data.page,
    pageSize: data.page_size
}))

export type PageRequest = z.infer<typeof PageRequestSchema>
