import { z } from 'zod'
import { PromotionStatus } from '@pentacore/models'

export const UpdateEventRequestSchema = z.object({
    name: z.string().min(3).optional(),
    promotionStart: z.coerce.date().optional(),
    promotionEnd: z.coerce.date().optional(),
    eventStart: z.coerce.date().optional(),
    eventEnd: z.coerce.date().optional(),
    status: z.nativeEnum(PromotionStatus).optional(),
    bannerUrls: z.string().optional().nullable(),
    couponIds: z.array(z.string()).optional(),
})

export type UpdateEventRequest = z.infer<typeof UpdateEventRequestSchema>
