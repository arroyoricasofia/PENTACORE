import { UserType } from '@pentacore/models'
import { z } from 'zod'


export const CustomerIndexRequestSchema = 
    z.object({
        page: z.coerce.number().positive().optional().default(1),
        type: z.preprocess((val) => {
            if (typeof val === 'string') return [val];
            return val;
        }, z.nativeEnum(UserType).array().optional()),
        query: z.string().optional(),
    })

export type CustomerIndexRequest = z.infer<typeof CustomerIndexRequestSchema>