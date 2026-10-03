import { z } from 'zod';

export const AdjustUndeliveredPurchaseOrderItemRequestSchemaRaw = z.object({
  supplier_id:  z.string().uuid(),
  variation_id: z.coerce.number().int().positive(),
  amount:       z.coerce.number().positive(),
});

export const AdjustUndeliveredPurchaseOrderItemRequestSchema =
  AdjustUndeliveredPurchaseOrderItemRequestSchemaRaw.transform((data) => ({
    supplierId:  data.supplier_id,
    variationId: data.variation_id,
    amount:      data.amount,
  }));

export type AdjustUndeliveredPurchaseOrderItemRequestRaw = z.infer<
  typeof AdjustUndeliveredPurchaseOrderItemRequestSchemaRaw
>;

export type AdjustUndeliveredPurchaseOrderItemRequest = z.infer<
  typeof AdjustUndeliveredPurchaseOrderItemRequestSchema
>;
