import { z } from 'zod';
import { ConfirmInventoryOrderItemSchema } from "../inventory_order/confirm_inventory_order_item.validator.js";

export const ConfirmTransferOrderRequestSchema = z.object({
    inventoryOrderId: z.string(),
    note: z.string().optional(),
    items: z.array(ConfirmInventoryOrderItemSchema),
    staff: z.string().array().default([])
});

export type ConfirmTransferOrderRequest = z.infer<typeof ConfirmTransferOrderRequestSchema>;