import type { SupplyType } from '../../enums/supply_type.js'
import type { CustomerOrderStatus } from '../../enums/customer_order_status.js'
import type { DeliveryMethod } from '../../enums/delivery_method.js'
import type { Variation } from '../variation/variation.dto.js'

export interface QuotationItem {
  id: number
  orderId: string
  variationId: number
  quantity: number
  unitPrice: string
  subtotal: string
  discountTotal: string
  totalAmount: string
  supply: SupplyType
  releasedQuantity: number
  createdAt: string
  updatedAt: string
  variation: Variation | null
}

export interface Quotation {
  id: string
  userId: string
  warehouseId: string | null
  shippingAddress: string | null
  billingAddress: string | null
  customerEmail: string | null
  customerPhone: string | null
  shippingMethod: string
  subtotal: string
  discountTotal: string
  totalAmount: string
  shippingAmount: string
  couponCode: string | null
  customerCouponId: number | null
  status: CustomerOrderStatus | null
  deliveryMethod: DeliveryMethod | null
  items: QuotationItem[]
  createdAt: string
  updatedAt: string
}
