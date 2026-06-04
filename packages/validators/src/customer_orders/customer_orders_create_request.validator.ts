import { z } from 'zod'
import { DeliveryMethod, PaymentMethodType } from '@pentacore/models'

// Xendit-based payment types that require a channelCode.
// PENTACORE_WALLET is intentionally excluded — it is an internal payment.
const DIGITAL_PAYMENT_TYPES = new Set<string>([
  PaymentMethodType.EWALLET,
  PaymentMethodType.OVER_THE_COUNTER,
  PaymentMethodType.VIRTUAL_ACCOUNT,
  PaymentMethodType.DIRECT_DEBIT,
  PaymentMethodType.QR_CODE,
  PaymentMethodType.CARD,
])

export const CustomerOrderCreateRequestSchema = z.object({
  warehouseId: z.string().uuid().optional(),
  shippingAddress: z.string(),
  billingAddress: z.string().optional(),
  customerEmail: z.preprocess((val) => (val === '' ? undefined : val), z.string().email().optional()),
  customerPhone: z.preprocess((val) => (val === '' ? undefined : val), z.string().optional()),
  shippingMethod: z.nativeEnum(DeliveryMethod),
  customerCouponId: z.coerce.number().positive().optional(),
  items: z.array(z.object({
    variationId: z.coerce.number().positive(),
    quantity: z.coerce.number().positive()
  })).min(1),
  paymentMethodType: z.nativeEnum(PaymentMethodType).optional(),
  channelCode: z.string().optional(),
  isDirectCheckout: z.boolean().optional(),
  customerPaymentMethodId: z.coerce.number().optional(),
}).refine(
  (data) => {
    // warehouseId is required for PICKUP orders
    if (data.shippingMethod === DeliveryMethod.PICKUP) {
      return Boolean(data.warehouseId)
    }
    return true
  },
  {
    message: 'A warehouseId is required for pickup orders.',
    path: ['warehouseId'],
  }
).refine(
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