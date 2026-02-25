import { z } from 'zod';
import {InventoryOrderItemRequestSchema} from "../inventory_order/inventory_order_item.validator.js";

export const TransferOrderCreateRequestSchema = z.object({
    name: z.string(),
    fromWarehouseId: z.uuid(),
    warehouseId: z.uuid(),
    expectedDeliveryDate: z.coerce.date(),
    note: z.string().optional(),
    items: z.array(InventoryOrderItemRequestSchema),
});

export type TransferOrderCreateRequest = z.infer<typeof TransferOrderCreateRequestSchema>;