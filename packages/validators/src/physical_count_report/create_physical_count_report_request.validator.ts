import { z } from 'zod'
import {PhysicalCountReportRequestItemSchema} from "./physical_count_report_request_item.validator.js";
import {InventoryReportTime} from "@pentacore/models";

export const CreatePhysicalCountReportRequestSchema = z.object({
    warehouseId:  z.string(),
    countedBy: z.string(),
    note: z.string().optional(),
    time: z.enum(InventoryReportTime),
    items:  z.array(PhysicalCountReportRequestItemSchema),
})

export type CreatePhysicalCountReportRequest = z.infer<typeof CreatePhysicalCountReportRequestSchema>