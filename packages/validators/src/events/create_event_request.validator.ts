import { z } from 'zod'
import { PromotionStatus } from '@pentacore/models'

export const CreateEventRequestSchema = z.object({
    name: z.string().min(3),
    promotionStart: z.coerce.date(),
    promotionEnd: z.coerce.date(),
    eventStart: z.coerce.date(),
    eventEnd: z.coerce.date(),
    status: z.nativeEnum(PromotionStatus).default(PromotionStatus.ACTIVE),
    bannerUrls: z.string().optional().nullable(),
    couponIds: z.array(z.string()).optional(),
}).refine(data => data.promotionStart <= data.promotionEnd, {
    message: "Promotion start date must be before or equal to promotion end date",
    path: ["promotionStart"]
}).refine(data => data.eventStart <= data.eventEnd, {
    message: "Event start date must be before or equal to event end date",
    path: ["eventStart"]
})

export type CreateEventRequest = z.infer<typeof CreateEventRequestSchema>
