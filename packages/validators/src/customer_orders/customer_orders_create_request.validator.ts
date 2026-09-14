import { z } from 'zod'
import { DeliveryMethod } from '@pentacore/models'
import { optionalPhoneValidator } from '../shared/phone.validator.js'

export const CustomerOrderCreateRequestSchema = z.object({
  warehouseId: z.uuid({ message: 'Invalid warehouse ID format' }),
  shippingAddress: z.string(),
  billingAddress: z.string().optional(),
  customerEmail: z.preprocess((val) => (val === '' ? undefined : val), z.email().optional()),
  customerPhone: optionalPhoneValidator,
  shippingMethod: z.enum(DeliveryMethod),
  customerCouponId: z.coerce.number().positive().optional(),
  items: z.array(z.object({
    variationId: z.coerce.number().positive(),
    quantity: z.coerce.number().positive()
  })).min(1),
  isDirectCheckout: z.boolean().optional(),
  shippingAddressId: z.uuid().optional(),
  cityCode: z.string().optional(),
  paymentMethodType: z.string().optional(),
  channelCode: z.string().optional(),
})

export type CustomerOrderCreateRequest = z.infer<typeof CustomerOrderCreateRequestSchema>

