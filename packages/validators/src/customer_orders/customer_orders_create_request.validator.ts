import { z } from 'zod'
import { DeliveryMethod, PaymentMethodType } from '@pentacore/models'

const DIGITAL_PAYMENT_TYPES = new Set<string>([
  PaymentMethodType.EWALLET,
  PaymentMethodType.OVER_THE_COUNTER,
  PaymentMethodType.VIRTUAL_ACCOUNT,
  PaymentMethodType.DIRECT_DEBIT,
  PaymentMethodType.QR_CODE,
  PaymentMethodType.CARD,
])

export const CustomerOrderCreateRequestSchema = z.object({
  warehouseId: z.uuid({ message: 'Invalid warehouse ID format' }),
  shippingAddress: z.string(),
  billingAddress: z.string().optional(),
  customerEmail: z.preprocess((val) => (val === '' ? undefined : val), z.email().optional()),
  customerPhone: z.preprocess((val) => (val === '' ? undefined : val), z.string().optional()),
  shippingMethod: z.enum(DeliveryMethod),
  customerCouponId: z.coerce.number().positive().optional(),
  items: z.array(z.object({
    variationId: z.coerce.number().positive(),
    quantity: z.coerce.number().positive()
  })).min(1),
  paymentMethodType: z.enum(PaymentMethodType).optional(),
  channelCode: z.string().optional(),
  isDirectCheckout: z.boolean().optional(),
  customerPaymentMethodId: z.coerce.number().optional(),
}).refine(
  (data) => {
    if (data.customerPaymentMethodId) {
      return true
    }
    if (data.paymentMethodType && DIGITAL_PAYMENT_TYPES.has(data.paymentMethodType)) {
      return Boolean(data.channelCode?.trim())
    }
    return true
  },
  {
    message: 'A channelCode is required when a digital payment method is selected.',
    path: ['channelCode'],
  }
)

export type CustomerOrderCreateRequest = z.infer<typeof CustomerOrderCreateRequestSchema>
