import { z } from 'zod'
import {DateRangeRequestSchema} from "../shared/date_range_request.validator.js";
import {CustomerOrderStatus} from "@pentacore/models";

export const CustomerOrderReleaseIndexRawSchema = z.object({
    warehouse_id: z.uuid().optional(),
    query: z.string().optional(),
    range: DateRangeRequestSchema.optional(),
    status: z.enum(CustomerOrderStatus).array().optional(),
    page: z.coerce.number().positive().optional().default(1),
    page_size: z.coerce.number().positive().optional().default(20)
})

export const CustomerOrderReleaseIndexSchema = CustomerOrderReleaseIndexRawSchema.transform((data) => ({
    warehouseId: data.warehouse_id,
    query: data.query,
    range: data.range,
    status: data.status,
    page: data.page,
    pageSize: data.page_size
}))

export type CustomerOrderReleaseIndexRaw = z.input<typeof CustomerOrderReleaseIndexRawSchema>

export type CustomerOrderReleaseIndex = z.infer<typeof CustomerOrderReleaseIndexSchema>
