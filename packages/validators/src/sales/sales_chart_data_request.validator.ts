import { z } from 'zod'

export const SalesChartDataRequestSchema = z.object({
  skuId: z.string().min(1),
  storeId: z.string().optional(),
  historicalWeeks: z.coerce.number().int().min(1).max(520).optional().default(4),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  interval: z.enum(['daily', 'weekly', 'monthly']).optional(),
})

export type SalesChartDataRequest = z.infer<typeof SalesChartDataRequestSchema>
