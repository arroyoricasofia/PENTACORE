import { z } from 'zod'
import {DateRangeRequestSchema} from "../shared/date_range_request.validator.js";

export const StockMovementIndexRequestSchemaRaw = z.object({
    page: z.coerce.number().int().positive().default(1),
    warehouse_id: z.uuid().optional(),
    query: z.string().optional(),
    category: z.coerce.number().optional(),
    sub_category: z.coerce.number().optional(),
    date: DateRangeRequestSchema.optional(),
    page_size: z.coerce.number().int().positive().max(100).default(20),
})

export const StockMovementIndexRequestSchema = StockMovementIndexRequestSchemaRaw.transform((data) => ({
    page: data.page,
    category: data.category,
    warehouseId: data.warehouse_id,
    query: data.query,
    subCategory: data.sub_category,
    date: data.date,
    pageSize: data.page_size,
}))

export type StockMovementIndexRequestRaw = z.infer<typeof StockMovementIndexRequestSchemaRaw>

export type StockMovementIndexRequest = z.infer<typeof StockMovementIndexRequestSchema>
