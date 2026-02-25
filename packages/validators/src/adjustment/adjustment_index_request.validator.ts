import { z } from 'zod'
import {AdjustmentStatus} from "@pentacore/models";

export const AdjustmentIndexRequestSchema = z.object({
    page: z.number().int().positive().default(1),
    warehouse_id:  z.uuid().optional().nullable(),
    status: z.enum(AdjustmentStatus).array().optional().nullable(),
}).transform((data) => ({
    page: data.page,
    warehouseId: data.warehouse_id,
    status: data.status,
}))

export type AdjustmentIndexRequest = z.infer<typeof AdjustmentIndexRequestSchema>
