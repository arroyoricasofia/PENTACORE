import { InventoryOrderItemRequestSchema } from '../inventory_order/inventory_order_item.validator.js'
import { z } from 'zod'

export const PurchaseRequisitionCreateRequestSchema = z.object({
  warehouseId: z.uuid().nullable().optional(),
  supplierId: z.uuid().nullable().optional(),
  type: z.string().nullable().optional(),
  expectedDeliveryDate: z.coerce.date().nullable().optional(),
  expectedPallets: z.coerce.number().int().nonnegative().nullable().optional(),
  note: z.string().trim().min(1).optional(),
  items: z.array(InventoryOrderItemRequestSchema).min(1),
})

export type PurchaseRequisitionCreateRequest = z.infer<typeof PurchaseRequisitionCreateRequestSchema>