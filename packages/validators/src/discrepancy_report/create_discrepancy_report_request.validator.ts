import {z} from 'zod';

export const CreateDiscrepancyReportRequestSchema = z.object({
})

export type CreateDiscrepancyReportRequest = z.infer<typeof CreateDiscrepancyReportRequestSchema>;