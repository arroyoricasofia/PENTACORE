import { z } from 'zod'

export const SalesIndexRequestSchema =  z.object({
    from: z.coerce.date().optional(),
    fromDate: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    toDate: z.coerce.date().optional(),
    groupBy: z.enum(['day', 'week', 'month']).optional().default('day'),
    limit: z.coerce.number().optional().default(20),
    warehouseId: z.string().uuid().optional(),
}).refine(
    (data) => {
        const fromVal = data.from ?? data.fromDate
        const toVal = data.to ?? data.toDate
        if (fromVal && toVal) {
            return fromVal <= toVal;
        }
        return true;
    },
    {
        message: 'fromDate must be before toDate',
    }
).transform((data) => ({
    fromDate: data.from ?? data.fromDate,
    toDate: data.to ?? data.toDate,
    groupBy: data.groupBy,
    limit: data.limit,
    warehouseId: data.warehouseId,
}))


export type SalesIndexRequest = Partial<z.infer<typeof SalesIndexRequestSchema>>