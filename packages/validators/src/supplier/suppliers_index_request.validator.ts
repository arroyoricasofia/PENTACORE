import { z } from 'zod'
import {PurchaseOrderType} from "@pentacore/models";

export const SuppliersIndexRequestSchemaRaw = z.object({
  type: z.enum(PurchaseOrderType).optional(),
  page: z.coerce.number().int().positive().default(1),
  include_deleted: z.coerce.boolean().default(true),
  query: z.string().optional(),
  search: z.string().optional(),
})

export const SuppliersIndexRequestSchema = SuppliersIndexRequestSchemaRaw.transform((data) => ({
  page: data.page,
  type: data.type,
  includeDeleted: data.include_deleted,
  query: data.query || data.search,
}))

export type SuppliersIndexRequestRaw = z.infer<typeof SuppliersIndexRequestSchemaRaw>

export type SuppliersIndexRequest = z.infer<typeof SuppliersIndexRequestSchema>
