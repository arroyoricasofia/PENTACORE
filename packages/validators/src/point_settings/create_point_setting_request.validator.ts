import { z } from 'zod'
import { PromotionStatus } from '@pentacore/models'

export const CreatePointSettingRequestSchema = z.object({
    category: z.string().min(1),
    baseRulePoints: z.coerce.number().min(0),
    baseRuleAmount: z.coerce.number().min(0.01),
    incrementalRulePoints: z.coerce.number().min(0),
    incrementalRuleAmount: z.coerce.number().min(0.01),
    status: z.nativeEnum(PromotionStatus).default(PromotionStatus.ACTIVE),
})

export type CreatePointSettingRequest = z.infer<typeof CreatePointSettingRequestSchema>
