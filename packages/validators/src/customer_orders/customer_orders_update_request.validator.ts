import { z } from 'zod'
import { DeliveryMethod, CustomerOrderStatus } from '@pentacore/models'

export const CustomerOrderUpdateRequestSchema = z.object({
  // Customer fields
  warehouseId: z.uuid().optional(),
  shippingAddress: z.string().optional(),
  billingAddress: z.string().optional(),
  customerEmail: z.preprocess((val) => (val === '' ? undefined : val), z.string().email().optional()),
  customerPhone: z.preprocess((val) => (val === '' ? undefined : val), z.string().optional()),
  shippingMethod: z.enum(DeliveryMethod).optional(),
  customerCouponId: z.coerce.number().positive().optional(),
  items: z.array(z.object({
    variationId: z.coerce.number().positive(),
    quantity: z.coerce.number().positive()
  })).optional(),

  // Employee fields
  status: z.enum(CustomerOrderStatus).optional(),
  notes: z.string().optional(),
})

export type CustomerOrderUpdateRequest = z.infer<typeof CustomerOrderUpdateRequestSchema>
