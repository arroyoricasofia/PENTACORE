import { z } from 'zod';
import {SupplyType} from "@pentacore/models";

export const UpdateInventoryOrderItemRequestSchema = z.object({
    itemId: z.coerce.number().positive(),
    variationId: z.coerce.number().positive().optional(),
    expectedAmount: z.coerce.number().nonnegative().optional(),
    supply: z.enum(SupplyType).optional(),
    receivedGood: z.coerce.number().nonnegative().optional(),
    receivedDamaged: z.coerce.number().nonnegative().optional(),
    receivedSemiDamaged: z.coerce.number().nonnegative().optional(),
});

export type UpdateInventoryOrderItemRequest = z.infer<typeof UpdateInventoryOrderItemRequestSchema>;