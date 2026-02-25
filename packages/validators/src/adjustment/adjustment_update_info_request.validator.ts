import { z } from 'zod'

export const AdjustmentUpdateInfoRequestSchema = z.object({
    warehouseSupervisorId:  z.string().optional().nullable(),
    reason: z.string().optional().nullable(),
})

export type AdjustmentUpdateInfoRequest = z.infer<typeof AdjustmentUpdateInfoRequestSchema>
