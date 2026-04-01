import { z } from 'zod'

export const SalesIndexRequestSchema =  z.object({
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    groupBy: z.enum(['day', 'week', 'month']).optional().default('day'),
    limit: z.coerce.number().optional().default(20),
}).refine(
    (data) => {
        if (data.from && data.to) {
            return data.from <= data.to;
        }
        return true;
    },
    {
        message: 'fromDate must be before toDate',
    }
).transform((data) => ({
    fromDate: data.from,
    toDate: data.to,
    groupBy: data.groupBy,
    limit: data.limit,
}))


export type SalesIndexRequest = z.infer<typeof SalesIndexRequestSchema>