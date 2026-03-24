import { z } from 'zod'

export const SalesIndexRequestSchema =  z.object({
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
}).refine(
    (data) => {
        if (data.from && data.to) {
            return data.from <= data.to;
        }
        return true; // if one of the dates is not provided, consider it valid
    },
    {
        message: 'fromDate must be before toDate',
    }
).transform((data) => ({
    fromDate: data.from,
    toDate: data.to,
}))


export type SalesIndexRequest = z.infer<typeof SalesIndexRequestSchema>