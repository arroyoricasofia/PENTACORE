import { z } from 'zod'
import {AdjustmentReason} from "@pentacore/models";

export const AdjustmentUpdateInfoRequestSchema = z.object({
    warehouseSupervisorId:  z.string().optional().nullable(),
    reason: z.enum(AdjustmentReason).optional().nullable(),
    details: z.string().optional().nullable()
})

export type AdjustmentUpdateInfoRequest = z.infer<typeof AdjustmentUpdateInfoRequestSchema>
