import { z } from 'zod';

export const MarkPurchaseOrderPaidRequestSchemaRaw = z.object({
  credit_amount: z.coerce.number().min(0).optional(),
});

export const MarkPurchaseOrderPaidRequestSchema =
  MarkPurchaseOrderPaidRequestSchemaRaw.transform((data) => ({
    creditAmount: data.credit_amount,
  }));

export type MarkPurchaseOrderPaidRequestRaw = z.infer<
  typeof MarkPurchaseOrderPaidRequestSchemaRaw
>;

export type MarkPurchaseOrderPaidRequest = z.infer<
  typeof MarkPurchaseOrderPaidRequestSchema
>;
