import { z } from 'zod'

export const SupplierStocksIndexRequestSchemaRaw = z.object({
  page: z.coerce.number().int().positive().default(1),
  query: z.string().optional(),
  page_size: z.coerce.number().int().positive().max(100).default(20),
  category: z.coerce.number().int().positive().optional(),
  sub_category: z.coerce.number().int().positive().optional(),
  supplier_id: z.string(),
})

export const SupplierStocksIndexRequestSchema = SupplierStocksIndexRequestSchemaRaw.transform((data) => ({
  page: data.page,
  query: data.query,
  category: data.category,
  subCategory: data.sub_category,
  pageSize: data.page_size,
  supplierId: data.supplier_id,
}))

export type SupplierStocksIndexRequestRaw = z.infer<typeof SupplierStocksIndexRequestSchemaRaw>

export type SupplierStocksIndexRequest = z.infer<typeof SupplierStocksIndexRequestSchema>