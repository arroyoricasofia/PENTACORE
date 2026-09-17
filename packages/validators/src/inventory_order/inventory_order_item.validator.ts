import { z } from 'zod';
import {SupplyType} from "@pentacore/models";

export const InventoryOrderItemRequestSchema = z.object({
    variationId: z.coerce.number().int().positive(),
    amount: z.coerce.number().int().positive(),
    supply: z.enum(SupplyType).default(SupplyType.GOOD),
    price: z.coerce.number().positive().optional(),
});

export type InventoryOrderItemRequest = z.infer<typeof InventoryOrderItemRequestSchema>;