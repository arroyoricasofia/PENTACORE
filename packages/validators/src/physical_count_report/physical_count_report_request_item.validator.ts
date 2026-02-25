import { z } from 'zod'

export const PhysicalCountReportRequestItemSchema = z.object({
    variationId:  z.number().positive(),
    good: z.number().int().nonnegative().nullable(),
    semiDamaged: z.number().int().nonnegative().nullable(),
    damaged: z.number().int().nonnegative().nullable(),
})

export type PhysicalCountReportRequestItem = z.infer<typeof PhysicalCountReportRequestItemSchema>