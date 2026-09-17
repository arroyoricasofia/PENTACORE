import { z } from 'zod'

export const RedispatchDeliveryRequestSchema = z.object({
    courier: z.string().trim().max(255).optional().nullable(),
    note: z.string().trim().max(1000).optional().nullable(),
})

export type RedispatchDeliveryRequest = z.infer<typeof RedispatchDeliveryRequestSchema>

