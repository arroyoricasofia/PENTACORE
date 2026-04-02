import { z } from 'zod';
import { ConfirmInventoryOrderItemSchema } from "../inventory_order/confirm_inventory_order_item.validator.js";

export const ConfirmTransferOrderRequestSchema = z.object({
    note: z.string().nullable().optional().transform((value) => value ?? undefined),
    items: z.array(ConfirmInventoryOrderItemSchema),
    staff: z.string().array().default([])
});

export type ConfirmTransferOrderRequest = z.infer<typeof ConfirmTransferOrderRequestSchema>;