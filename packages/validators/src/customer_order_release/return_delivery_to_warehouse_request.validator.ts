import { z } from 'zod'

export const ReturnDeliveryToWarehouseRequestSchema = z.object({
    reason: z.string().trim().max(255).optional().nullable(),
    note: z.string().trim().max(1000).optional().nullable(),
    evidenceFileIds: z.array(z.string().uuid()).optional().nullable(),
})

export type ReturnDeliveryToWarehouseRequest = z.infer<typeof ReturnDeliveryToWarehouseRequestSchema>
