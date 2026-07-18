import {z} from 'zod';

export const DiscrepancyReportIndexParamsSchema = z.object({
})

export type DiscrepancyReportIndexParams = z.infer<typeof DiscrepancyReportIndexParamsSchema>;