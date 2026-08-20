import { UserType } from '@pentacore/models'
import { z } from 'zod'


export const CustomerIndexRequestSchema = 
    z.object({
        page: z.coerce.number().positive().optional().default(1),
        type: z.preprocess((val) => {
            if (typeof val === 'string') return [val];
            return val;
        }, z.enum(UserType).array().optional()),
        query: z.string().optional(),
        inactivity: z.enum(['active', 'inactive']).optional(),
        inactivityReason: z.enum(['no_orders_ever', 'no_order_in_last_14_days']).optional(),
        hasPendingDiscounts: z.coerce.boolean().optional(),
        orderStartDate: z.string().optional(),
        orderEndDate: z.string().optional(),
        sort: z.enum(['createdAt', 'lastOrderAt', 'ordersCount', 'pendingDiscounts']).optional().default('createdAt'),
        direction: z.enum(['asc', 'desc']).optional().default('desc'),
    })

export type CustomerIndexRequest = z.infer<typeof CustomerIndexRequestSchema>
