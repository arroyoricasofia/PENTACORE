import { z } from 'zod'

export const PhysicalCountReportRequestItemSchema = z.object({
    variationId:  z.coerce.number().positive(),
    good: z.coerce.number().int().nonnegative().nullable(),
    semiDamaged: z.coerce.number().int().nonnegative().nullable(),
    damaged: z.coerce.number().int().nonnegative().nullable(),
})

export type PhysicalCountReportRequestItem = z.infer<typeof PhysicalCountReportRequestItemSchema>