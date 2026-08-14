import { z } from 'zod'
import { PurchaseRequisitionItemRequestSchema } from './create_purchase_requisition_request.validator.js'

export const PurchaseRequisitionUpdateRequestSchema = z.object({
  warehouseId: z.uuid().nullable().optional(),
  supplierId: z.uuid().nullable().optional(),
  expectedDeliveryDate: z.coerce.date().nullable().optional(),
  expectedPallets: z.coerce.number().int().nonnegative().nullable().optional(),
  note: z.string().trim().min(1).optional(),
  items: z.array(PurchaseRequisitionItemRequestSchema).min(1),
})

export type PurchaseRequisitionUpdateRequest = z.infer<typeof PurchaseRequisitionUpdateRequestSchema>