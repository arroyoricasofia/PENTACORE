import { z } from 'zod'
import {SupplyType} from "@pentacore/models";

export const AdjustmentUpdateItemRequestSchema = z.object({
    variationId: z.coerce.number().nullable(),
    amount: z.coerce.number().nullable(),
    supply: z.enum(SupplyType).nullable()
})

export type AdjustmentUpdateItemRequest = z.infer<typeof AdjustmentUpdateItemRequestSchema>
