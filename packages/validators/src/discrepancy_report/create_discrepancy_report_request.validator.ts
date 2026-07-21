import { z } from 'zod'
import { DiscrepancyReportReason } from '@pentacore/models'
import { DiscrepancyReportItemRequestSchema } from './discrepancy_report_item.validator.js'

export const CreateDiscrepancyReportRequestSchema = z.object({
  warehouseId: z.uuid(),
  inventoryOrderId: z.uuid().nullable().optional(),
  pallet: z.coerce.number().int().nonnegative().nullable().optional(),
  reason: z.enum(DiscrepancyReportReason),
  description: z.string().max(2000).nullable().optional(),
  warehouseSupervisorId: z.uuid(),
  items: z.array(DiscrepancyReportItemRequestSchema).min(1),
  attachmentIds: z.array(z.uuid()).max(8).optional(),
})

export type CreateDiscrepancyReportRequest = z.infer<typeof CreateDiscrepancyReportRequestSchema>