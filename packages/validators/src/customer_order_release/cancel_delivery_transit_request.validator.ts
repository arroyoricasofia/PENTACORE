import { z } from 'zod'

export const CancelDeliveryTransitRequestSchema = z.object({
    reason: z.string().trim().min(1, 'Reason is required').max(255),
    note: z.string().trim().max(1000).optional().nullable(),
})

export type CancelDeliveryTransitRequest = z.infer<typeof CancelDeliveryTransitRequestSchema>
