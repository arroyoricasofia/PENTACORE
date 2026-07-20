import { z } from 'zod'
import { InventoryOrderItemRequestSchema } from '../inventory_order/inventory_order_item.validator.js'

export const PurchaseRequisitionUpdateRequestSchema = z.object({
  expectedPallets: z.coerce.number().int().nonnegative().nullable().optional(),
  note: z.string().trim().min(1).optional(),
  items: z.array(InventoryOrderItemRequestSchema).min(1),
})

export type PurchaseRequisitionUpdateRequest = z.infer<typeof PurchaseRequisitionUpdateRequestSchema>