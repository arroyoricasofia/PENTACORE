import { z } from 'zod';
import {SupplyType} from "@pentacore/models";

export const AdjustmentItemCreateRequestSchema = z.object({
    variationId: z.coerce.number(),
    amount: z.coerce.number().refine(n => n !== 0, { message: 'Adjustment amount cannot be zero' }),
    supply: z.enum(SupplyType).default(SupplyType.GOOD)
});

export type AdjustmentItemCreateRequest = z.infer<typeof AdjustmentItemCreateRequestSchema>;