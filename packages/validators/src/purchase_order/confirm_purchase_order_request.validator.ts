import { z } from 'zod';
import { ConfirmInventoryOrderItemSchema, ConfirmDiscrepancyReportSchema } from "../inventory_order/confirm_inventory_order_item.validator.js";

export const ConfirmPurchaseOrderRequestSchema = z.object({
    note: z.string().nullable().optional().transform((value) => value ?? undefined),
    receivedPallets: z.coerce.number().int().nonnegative().nullable().optional(),
    items: z.array(ConfirmInventoryOrderItemSchema),
    staff: z.string().array().default([]),
    warehouseId: z.uuid().optional(),
    discrepancies: z.array(ConfirmDiscrepancyReportSchema).optional(),
    attachmentIds: z.uuid().array().optional(),
    receivedAt: z.coerce.date().nullable().optional(),
});

export type ConfirmPurchaseOrderRequest = z.infer<typeof ConfirmPurchaseOrderRequestSchema>;