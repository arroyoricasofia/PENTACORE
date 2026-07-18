import { z } from 'zod'

export const ApproveDiscrepancyReportRequestSchema = z.object({
})

export type ApproveDiscrepancyReportRequest = z.infer<typeof ApproveDiscrepancyReportRequestSchema>;