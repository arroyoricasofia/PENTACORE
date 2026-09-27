import { z } from 'zod';
import {InventoryOrderItemRequestSchema} from "../inventory_order/inventory_order_item.validator.js";

export const PurchaseOrderCreateRequestSchema = z.object({
    name: z.string().trim().min(1).optional(),
    warehouseId: z.uuid(),
    expectedDeliveryDate: z.coerce.date(),
    note: z.string().trim().min(1).optional(),
    purchaseRequisitionId: z.uuid(),
    expectedPallets: z.number().int().nonnegative().nullish(),
    expectedContainers: z.number().int().nonnegative().nullish(),
    attachmentFileId: z.string().uuid().nullish(),
    items: z.array(InventoryOrderItemRequestSchema).min(1),
    paid: z.boolean().optional(),
    creditAmount: z.coerce.number().min(0).optional(),
    credit_amount: z.coerce.number().min(0).optional(),
});

export type PurchaseOrderCreateRequest = z.infer<typeof PurchaseOrderCreateRequestSchema>;