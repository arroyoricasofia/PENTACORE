import {z} from 'zod';

export const UpdateDiscrepancyReportRequestSchema = z.object({
})

export type UpdateDiscrepancyReportRequest = z.infer<typeof UpdateDiscrepancyReportRequestSchema>;