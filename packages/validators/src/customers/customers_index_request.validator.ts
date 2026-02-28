import { z } from 'zod'
import {WarehouseScope} from "@pentacore/models";

export const CustomerIndexRequestSchema = 
    z.object({
        page: z.number().positive().optional().default(1),
    }
)

export type CustomerIndexRequest = z.infer<typeof CustomerIndexRequestSchema>