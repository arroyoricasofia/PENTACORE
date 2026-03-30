import { z } from 'zod'
import {DateRangeRequestSchema} from "../shared/date_range_request.validator.js";
import {CustomerOrderStatus, WarehouseReleaseQueueStatus} from "@pentacore/models";

export const CustomerOrderReleaseIndexRawSchema = z.object({
    warehouse_id: z.uuid().optional(),
    warehouseId: z.uuid().optional(),
    query: z.string().optional(),
    range: DateRangeRequestSchema.optional(),
    status: z.enum(CustomerOrderStatus).array().optional(),
    queueStatus: z.enum(WarehouseReleaseQueueStatus).optional(),
    page: z.coerce.number().positive().optional().default(1),
    page_size: z.coerce.number().positive().optional(),
    pageSize: z.coerce.number().positive().optional(),
})

export const CustomerOrderReleaseIndexSchema = CustomerOrderReleaseIndexRawSchema.transform((data) => ({
    warehouseId: data.warehouse_id ?? data.warehouseId,
    query: data.query,
    range: data.range,
    status: data.status,
    queueStatus: data.queueStatus,
    page: data.page,
    pageSize: data.page_size ?? data.pageSize ?? 20,
}))

export type CustomerOrderReleaseIndexRaw = z.input<typeof CustomerOrderReleaseIndexRawSchema>

export type CustomerOrderReleaseIndex = z.infer<typeof CustomerOrderReleaseIndexSchema>
