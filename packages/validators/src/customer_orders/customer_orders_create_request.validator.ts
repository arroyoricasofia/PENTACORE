import { z } from 'zod'
import { DeliveryMethod } from '@pentacore/models'

export const CustomerOrderCreateRequestSchema = z.object({
  warehouseId: z.string().uuid(),
  shippingAddress: z.string(),
  billingAddress: z.string().optional(),
  customerEmail: z.string().email().optional(),
  customerPhone: z.string().optional(),
  shippingMethod: z.nativeEnum(DeliveryMethod),
  customerCouponId: z.coerce.number().positive().optional(),
  items: z.array(z.object({
    variationId: z.coerce.number().positive(),
    quantity: z.coerce.number().positive()
  })).min(1),
})

export type CustomerOrderCreateRequest = z.infer<typeof CustomerOrderCreateRequestSchema>