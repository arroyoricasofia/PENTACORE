import { z } from 'zod'
import {DateRangeRequestSchema} from "@pentacore/validators/shared/date_range_request.validator";
import {CustomerOrderReleaseStatus} from "@pentacore/models";

export const CustomerOrderReleaseIndexRawSchema = z.object({
    warehouse_id: z.uuid().optional(),
    query: z.string().optional(),
    range: DateRangeRequestSchema.optional(),
    status: z.enum(CustomerOrderReleaseStatus).array().optional()
})

export const CustomerOrderReleaseIndexSchema = CustomerOrderReleaseIndexRawSchema.transform((data) => ({
    warehouseId: data.warehouse_id,
    query: data.query,
    range: data.range,
    status: data.status,
}))

export type CustomerOrderReleaseIndexRaw = z.input<typeof CustomerOrderReleaseIndexRawSchema>

export type CustomerOrderReleaseIndex = z.infer<typeof CustomerOrderReleaseIndexSchema>
