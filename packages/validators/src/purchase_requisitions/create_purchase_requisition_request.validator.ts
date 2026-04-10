import { InventoryOrderItemRequestSchema } from '../inventory_order/inventory_order_item.validator.js'
import { z } from 'zod'

export const PurchaseRequisitionCreateRequestSchema = z.object({
  warehouseId: z.string().uuid(),
  note: z.string().trim().min(1).optional(),
  items: z.array(InventoryOrderItemRequestSchema).min(1),
})

export type PurchaseRequisitionCreateRequest = z.infer<typeof PurchaseRequisitionCreateRequestSchema>