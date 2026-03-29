import { z } from 'zod';
import { InventoryOrderItemRequestSchema } from '../inventory_order/inventory_order_item.validator.js';

export const UpdatePurchaseOrderItemsRequestSchema = z.object({
    items: z.array(InventoryOrderItemRequestSchema).min(1),
});

export type UpdatePurchaseOrderItemsRequest = z.infer<typeof UpdatePurchaseOrderItemsRequestSchema>;
