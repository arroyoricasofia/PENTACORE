import { z } from 'zod'

export const UpdatePhysicalCountReportItemRequestSchema = z.object({
    openingItems:  z.object({
        good: z.coerce.number().int().nonnegative().optional(),
        semiDamaged: z.coerce.number().int().nonnegative().optional(),
        damaged: z.coerce.number().int().nonnegative().optional(),
    }),
    closingItems:  z.object({
        good: z.coerce.number().int().nonnegative().optional(),
        semiDamaged: z.coerce.number().int().nonnegative().optional(),
        damaged: z.coerce.number().int().nonnegative().optional(),
    })
})

export type UpdatePhysicalCountReportItemRequest = z.infer<typeof UpdatePhysicalCountReportItemRequestSchema>