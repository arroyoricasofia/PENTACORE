import { z } from 'zod'

export const UpdatePhysicalCountReportItemRequestSchema = z.object({
    openingItems:  z.object({
        good: z.number().int().nonnegative().optional(),
        semiDamaged: z.number().int().nonnegative().optional(),
        damaged: z.number().int().nonnegative().optional(),
    }),
    closingItems:  z.object({
        good: z.number().int().nonnegative().optional(),
        semiDamaged: z.number().int().nonnegative().optional(),
        damaged: z.number().int().nonnegative().optional(),
    })
})

export type UpdatePhysicalCountReportItemRequest = z.infer<typeof UpdatePhysicalCountReportItemRequestSchema>