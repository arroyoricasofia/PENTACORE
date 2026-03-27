import { z } from 'zod'
import { DeliveryMethod, SupplyType } from '@pentacore/models'

export const QuotationCreateRequestSchema = z.object({
  customerId: z.string().uuid(),
  warehouseId: z.string().uuid(),
  shippingAddress: z.string().optional(),
  billingAddress: z.string().optional(),
  customerEmail: z.string().email().optional(),
  customerPhone: z.string().optional(),
  shippingMethod: z.nativeEnum(DeliveryMethod),
  couponId: z.coerce.number().positive().optional(),
  items: z.array(z.object({
    variationId: z.coerce.number().positive(),
    quantity: z.coerce.number().positive(),
    supply: z.nativeEnum(SupplyType).optional().default(SupplyType.GOOD),
    customPrice: z.coerce.number().positive().optional()
  })).min(1),
})

export type QuotationCreateRequest = z.infer<typeof QuotationCreateRequestSchema>
