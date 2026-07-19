import { z } from 'zod'

export const DiscrepancyReportItemRequestSchema = z.object({
  variationId: z.coerce.number().positive(),
  semiDamaged: z.coerce.number().min(0).default(0),
  damaged: z.coerce.number().min(0).default(0),
  sourceSupply: z.enum(['good', 'semi_damaged']).optional().default('good'),
  status: z.coerce.number().optional().default(1),
}).refine(data => data.semiDamaged > 0 || data.damaged > 0, {
  message: "At least one of semi-damaged or damaged quantities must be greater than 0",
  path: ["semiDamaged"]
})

export type DiscrepancyReportItemRequest = z.infer<typeof DiscrepancyReportItemRequestSchema>