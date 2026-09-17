import { z } from 'zod'
import { DeliveryStatus } from '@pentacore/models'

export const UpdateDeliveryWhereaboutsRequestSchema = z.object({
    status: z.nativeEnum(DeliveryStatus).optional(),
    note: z.string().trim().min(1, 'Note cannot be empty').max(1000),
})

export type UpdateDeliveryWhereaboutsRequest = z.infer<typeof UpdateDeliveryWhereaboutsRequestSchema>
