import { UserType } from '@pentacore/models'
import { z } from 'zod'


export const CustomerIndexRequestSchema = 
    z.object({
        page: z.number().positive().optional().default(1),
        type: z.enum(UserType).array().optional(),
    }
)

export type CustomerIndexRequest = z.infer<typeof CustomerIndexRequestSchema>