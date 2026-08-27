import { z } from 'zod'

export const SalesChartDataRequestSchema = z.object({
  skuId: z.string().min(1),
  storeId: z.string().optional(),
  historicalWeeks: z.coerce.number().int().min(1).max(520).optional().default(4),
})

export type SalesChartDataRequest = z.infer<typeof SalesChartDataRequestSchema>
