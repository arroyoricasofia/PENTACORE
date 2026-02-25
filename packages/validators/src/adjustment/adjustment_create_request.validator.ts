import { z } from 'zod'
import {AdjustmentItemCreateRequestSchema} from "../adjustment_item/adjustment_item_create_request.validator.js";

export const AdjustmentCreateRequestSchema = z.object({
    warehouseSupervisorId:  z.string(),
    date: z.coerce.date(),
    reason: z.string().optional().nullable(),
    items: AdjustmentItemCreateRequestSchema.array().min(1)
})

export type AdjustmentCreateRequest = z.infer<typeof AdjustmentCreateRequestSchema>
