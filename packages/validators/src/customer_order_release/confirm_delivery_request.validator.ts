import { z } from 'zod'

export const ConfirmDeliveryRequestSchema = z.object({
    receivedBy: z.string().trim().max(255).optional().nullable(),
    note: z.string().trim().max(1000).optional().nullable(),
    deliveryNotes: z.string().trim().max(1000).optional().nullable(),
    releaseId: z.string().uuid().optional().nullable(),
    deliveryId: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
    evidenceFileIds: z.array(z.string().uuid()).optional().nullable(),
    imageFileIds: z.array(z.string().uuid()).optional().nullable(),
})

export type ConfirmDeliveryRequest = z.infer<typeof ConfirmDeliveryRequestSchema>
