import { z } from 'zod'

export const DiscrepancyReportItemRequestSchema = z.object({

})

export type DiscrepancyReportItemRequest = z.infer<typeof DiscrepancyReportItemRequestSchema>;