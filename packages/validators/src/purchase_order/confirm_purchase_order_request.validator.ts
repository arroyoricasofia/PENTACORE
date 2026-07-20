import { z } from 'zod';
import { ConfirmInventoryOrderItemSchema, ConfirmDiscrepancyReportSchema } from "../inventory_order/confirm_inventory_order_item.validator.js";

export const ConfirmPurchaseOrderRequestSchema = z.object({
    note: z.string().optional(),
    receivedPallets: z.coerce.number().int().nonnegative().nullable().optional(),
    items: z.array(ConfirmInventoryOrderItemSchema),
    staff: z.string().array().default([]),
    warehouseId: z.string().uuid().optional(),
    discrepancies: z.array(ConfirmDiscrepancyReportSchema).optional(),
});

export type ConfirmPurchaseOrderRequest = z.infer<typeof ConfirmPurchaseOrderRequestSchema>;