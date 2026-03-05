import { z } from 'zod'
import {AdjustmentStatus} from "@pentacore/models";

export const AdjustmentIndexRequestRawSchema = z.object({
    page: z.coerce.number().int().positive().default(1),
    warehouse_id:  z.uuid().optional().nullable(),
    status: z.enum(AdjustmentStatus).array().optional().nullable(),
})

export const AdjustmentIndexRequestSchema = AdjustmentIndexRequestRawSchema.transform((data) => ({
    page: data.page,
    warehouseId: data.warehouse_id,
    status: data.status,
}))

export type AdjustmentIndexRequestRaw = z.input<typeof AdjustmentIndexRequestRawSchema>

export type AdjustmentIndexRequest = z.infer<typeof AdjustmentIndexRequestSchema>
