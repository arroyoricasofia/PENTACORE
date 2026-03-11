import { z } from 'zod'
import {DateRangeRequestSchema} from "../shared/date_range_request.validator.js";

export const StockMovementIndexRequestSchemaRaw = z.object({
    page: z.coerce.number().int().positive().default(1),
    category: z.coerce.number().optional(),
    subCategory: z.coerce.number().optional(),
    date: DateRangeRequestSchema.optional(),
    page_size: z.coerce.number().int().positive().max(100).default(20),
})

export const StockMovementIndexRequestSchema = StockMovementIndexRequestSchemaRaw.transform((data) => ({
    page: data.page,
    category: data.category,
    subCategory: data.subCategory,
    date: data.date,
    pageSize: data.page_size,
}))

export type StockMovementIndexRequestRaw = z.infer<typeof StockMovementIndexRequestSchemaRaw>

export type StockMovementIndexRequest = z.infer<typeof StockMovementIndexRequestSchema>
