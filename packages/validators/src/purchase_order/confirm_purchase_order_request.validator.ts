import { z } from 'zod';
import {ConfirmInventoryOrderItemSchema} from "../inventory_order/confirm_inventory_order_item.validator.js";

export const ConfirmPurchaseOrderRequestSchema = z.object({
    note: z.string().optional(),
    items: z.array(ConfirmInventoryOrderItemSchema),
    staff: z.string().array().default([]),
    warehouseId: z.string().uuid().optional(),
});

export type ConfirmPurchaseOrderRequest = z.infer<typeof ConfirmPurchaseOrderRequestSchema>;