import { z } from 'zod'
import {InventoryStatus} from '@pentacore/models';

export const InventoryIndexRequestSchema = z.object({
    page: z.coerce.number().int().positive().default(1),
    query: z.string().optional(),
    category: z.enum(InventoryStatus).array().optional(),
    date: z.coerce.date().optional(),
})

export type InventoryIndexRequest = z.infer<typeof InventoryIndexRequestSchema>