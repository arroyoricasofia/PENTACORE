import { z } from 'zod'
import {PurchaseOrderType} from "@pentacore/models";

export const SuppliersIndexRequestSchemaRaw = z.object({
    type: z.enum(PurchaseOrderType).optional(),
    page: z.coerce.number().int().positive().default(1),
    include_deleted: z.coerce.boolean().default(true),
})

export const SuppliersIndexRequestSchema = SuppliersIndexRequestSchemaRaw.transform((data) => ({
    page: data.page,
    type: data.type,
    includeDeleted: data.include_deleted,
}))

export type SuppliersIndexRequestRaw = z.infer<typeof SuppliersIndexRequestSchemaRaw>

export type SuppliersIndexRequest = z.infer<typeof SuppliersIndexRequestSchema>
