import { z } from 'zod';

export const IndexUndeliveredPurchaseOrderItemsRequestSchemaRaw = z.object({
  supplier_id: z.string().uuid(),
  query:       z.string().optional(),
  page:        z.coerce.number().int().positive().default(1),
  page_size:   z.coerce.number().int().positive().max(100).default(20),
});

export const IndexUndeliveredPurchaseOrderItemsRequestSchema =
  IndexUndeliveredPurchaseOrderItemsRequestSchemaRaw.transform((data) => ({
    supplierId: data.supplier_id,
    query:      data.query,
    page:       data.page,
    pageSize:   data.page_size,
  }));

export type IndexUndeliveredPurchaseOrderItemsRequestRaw = z.infer<
  typeof IndexUndeliveredPurchaseOrderItemsRequestSchemaRaw
>;

export type IndexUndeliveredPurchaseOrderItemsRequest = z.infer<
  typeof IndexUndeliveredPurchaseOrderItemsRequestSchema
>;
