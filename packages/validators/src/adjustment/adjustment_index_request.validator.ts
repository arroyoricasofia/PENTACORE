import { z } from 'zod'
import {AdjustmentStatus} from "@pentacore/models";

export const AdjustmentIndexRequestRawSchema = z.object({
    page: z.coerce.number().int().positive().default(1),
    warehouse_id:  z.uuid().optional().nullable(),
    status: z.enum(AdjustmentStatus).array().optional().nullable(),
    query: z.string().optional().nullable(),
})

export const AdjustmentIndexRequestSchema = AdjustmentIndexRequestRawSchema.transform((data) => ({
    page: data.page,
    warehouseId: data.warehouse_id,
    status: data.status,
    query: data.query,
}))

export interface AdjustmentIndexRequestRaw {
    page?: number;
    warehouse_id?: string | null;
    status?: AdjustmentStatus[] | null;
    query?: string | null;
}

export type AdjustmentIndexRequest = z.infer<typeof AdjustmentIndexRequestSchema>
