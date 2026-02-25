import { z } from 'zod'
import {PhysicalCountVarianceStatus} from "@pentacore/models";

export const PhysicalCountReportIndexRequestSchema = z.object({
    status: z.enum(PhysicalCountVarianceStatus).array().optional(),
    date: z.coerce.date().optional(),
    page: z.coerce.number().positive().default(1)
})

export type PhysicalCountReportIndexRequest = z.infer<typeof PhysicalCountReportIndexRequestSchema>