import { z } from 'zod'
import { PurchaseOrderType, SupplyType } from '@pentacore/models'

export const PurchaseRequisitionItemRequestSchema = z.object({
  variationId: z.coerce.number().int().positive(),
  amount: z.coerce.number().int().positive(),
  price: z.coerce.number().positive('Price must be greater than 0'),
  supply: z.enum(SupplyType).default(SupplyType.GOOD),
})

export type PurchaseRequisitionItemRequest = z.infer<typeof PurchaseRequisitionItemRequestSchema>

export const PurchaseRequisitionCreateRequestSchema = z.object({
  warehouseId: z.uuid().nullable().optional(),
  supplierId: z.uuid().nullable().optional(),
  type: z.enum(PurchaseOrderType),
  expectedDeliveryDate: z.coerce.date().nullable().optional(),
  expectedPallets: z.coerce.number().int().nonnegative().nullable().optional(),
  note: z.string().trim().min(1).optional(),
  items: z.array(PurchaseRequisitionItemRequestSchema).min(1),
})

export type PurchaseRequisitionCreateRequest = z.infer<typeof PurchaseRequisitionCreateRequestSchema>