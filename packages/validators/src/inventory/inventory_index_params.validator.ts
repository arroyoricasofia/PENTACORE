import { z } from 'zod'
import {InventoryStatus} from '@pentacore/models';

export const InventoryIndexRequestSchemaRaw = z.object({
    page: z.coerce.number().int().positive().default(1),
    query: z.string().optional(),
    category: z.coerce.number().optional(),
    subCategory: z.coerce.number().optional(),
    status: z.enum(InventoryStatus).array().optional(),
    date: z.coerce.date().optional(),
    page_size: z.coerce.number().int().positive().max(100).default(20),
})

export const InventoryIndexRequestSchema = InventoryIndexRequestSchemaRaw.transform((data) => ({
    page: data.page,
    query: data.query,
    category: data.category,
    subCategory: data.subCategory,
    status: data.status,
    date: data.date,
    pageSize: data.page_size,
}))

export type InventoryIndexRequestRaw = z.infer<typeof InventoryIndexRequestSchemaRaw>

export type InventoryIndexRequest = z.infer<typeof InventoryIndexRequestSchema>
