import { z } from 'zod'
import {AdjustmentItemCreateRequestSchema} from "../adjustment_item/adjustment_item_create_request.validator.js";
import {AdjustmentReason} from "@pentacore/models";

export const AdjustmentCreateRequestSchema = z.object({
    warehouseId: z.uuid(),
    reason: z.enum(AdjustmentReason),
    details: z.string().optional().nullable(),
    items: AdjustmentItemCreateRequestSchema.array().min(1),
    attachmentIds: z.array(z.uuid()).max(8).optional(),
}).superRefine((data, ctx) => {
    if (data.reason === AdjustmentReason.OTHER && (!data.details || data.details.trim() === '')) {
        ctx.addIssue({
            code: 'custom',
            path: ['details'],
            message: 'Details are required when reason is Other'
        })
    }
})

export type AdjustmentCreateRequest = z.infer<typeof AdjustmentCreateRequestSchema>
