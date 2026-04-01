import type { CustomerOrderItem } from '../releasing/customer-order-item.dto.js'

export interface RefundRequestItem {
  id: number
  refundRequestId: number
  orderItemId: string
  quantity: number
  refundAmount: string
  createdAt: string
  updatedAt: string
  orderItem: CustomerOrderItem | null
}
