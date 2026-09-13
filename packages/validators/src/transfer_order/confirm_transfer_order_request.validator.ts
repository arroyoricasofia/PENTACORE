import { z } from 'zod';
import { ConfirmInventoryOrderItemSchema, ConfirmDiscrepancyReportSchema } from "../inventory_order/confirm_inventory_order_item.validator.js";

export const ConfirmTransferOrderRequestSchema = z.object({
    note: z.string().nullable().optional().transform((value) => value ?? undefined),
    items: z.array(ConfirmInventoryOrderItemSchema),
    staff: z.string().array().default([]),
    discrepancies: z.array(ConfirmDiscrepancyReportSchema).optional(),
    attachmentIds: z.uuid().array().optional(),
    receivedAt: z.coerce.date().nullable().optional(),
});

export type ConfirmTransferOrderRequest = z.infer<typeof ConfirmTransferOrderRequestSchema>;