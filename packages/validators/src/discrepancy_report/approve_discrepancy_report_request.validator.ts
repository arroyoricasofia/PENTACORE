import { z } from 'zod'

export const ApproveDiscrepancyReportRequestSchema = z.object({
  remarks: z.string().max(2000).optional(),
})

export type ApproveDiscrepancyReportRequest = z.infer<typeof ApproveDiscrepancyReportRequestSchema>

export const RejectDiscrepancyReportRequestSchema = z.object({
  remarks: z.string().max(2000).optional(),
})

export type RejectDiscrepancyReportRequest = z.infer<typeof RejectDiscrepancyReportRequestSchema>