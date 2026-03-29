import { z } from 'zod'
import { PromotionStatus } from '@pentacore/models'

export const UpdatePointSettingRequestSchema = z.object({
    category: z.string().min(1).optional(),
    baseRulePoints: z.coerce.number().min(0).optional(),
    baseRuleAmount: z.coerce.number().min(0.01).optional(),
    incrementalRulePoints: z.coerce.number().min(0).optional(),
    incrementalRuleAmount: z.coerce.number().min(0.01).optional(),
    status: z.nativeEnum(PromotionStatus).optional(),
})

export type UpdatePointSettingRequest = z.infer<typeof UpdatePointSettingRequestSchema>
