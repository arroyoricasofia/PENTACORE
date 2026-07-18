import { z } from 'zod'
import { DiscrepancyReportStatus } from '@pentacore/models'

export const DiscrepancyReportIndexParamsSchema = z.object({
  page: z.coerce.number().int().positive().optional().default(1),
  pageSize: z.coerce.number().int().positive().optional().default(20),
  warehouseId: z.string().uuid().optional(),
  status: z.preprocess(
    (val) => (typeof val === 'string' ? [val] : val),
    z.array(z.nativeEnum(DiscrepancyReportStatus))
  ).optional(),
  query: z.string().optional(),
})

export type DiscrepancyReportIndexParams = z.infer<typeof DiscrepancyReportIndexParamsSchema>