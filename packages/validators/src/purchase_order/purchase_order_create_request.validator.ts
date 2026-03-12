import { z } from 'zod';
import {BudgetingRequestSchema} from "../budgeting/budgeting_request.validator.js";
import {InventoryOrderItemRequestSchema} from "../inventory_order/inventory_order_item.validator.js";

export const PurchaseOrderCreateRequestSchema = z.object({
    name: z.string(),
    supplierId: z.string(),
    warehouseId: z.uuid(),
    expectedDeliveryDate: z.coerce.date(),
    note: z.string().optional(),
    items: z.array(InventoryOrderItemRequestSchema),
    budgetingRequest: BudgetingRequestSchema.optional()
});

export type PurchaseOrderCreateRequest = z.infer<typeof PurchaseOrderCreateRequestSchema>;