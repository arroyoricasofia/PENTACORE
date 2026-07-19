import { z } from 'zod'
import { DiscrepancyReportReason } from '@pentacore/models'
import { DiscrepancyReportItemRequestSchema } from './discrepancy_report_item.validator.js'

export const UpdateDiscrepancyReportRequestSchema = z.object({
  warehouseId: z.string().uuid().optional(),
  inventoryOrderId: z.string().uuid().nullable().optional(),
  pallet: z.coerce.number().int().nonnegative().nullable().optional(),
  reason: z.nativeEnum(DiscrepancyReportReason).optional(),
  description: z.string().max(2000).nullable().optional(),
  warehouseSupervisorId: z.string().uuid().optional(),
  items: z.array(DiscrepancyReportItemRequestSchema).min(1).optional(),
  attachmentIds: z.array(z.string().uuid()).max(8).optional(),
})

export type UpdateDiscrepancyReportRequest = z.infer<typeof UpdateDiscrepancyReportRequestSchema>