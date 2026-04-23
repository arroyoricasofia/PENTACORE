import type { CustomerOrderItem } from '../releasing/customer-order-item.dto.js'
import type { SupplyType } from '../../enums/supply_type.js'

export interface RefundRequestItem {
  id: number
  refundRequestId: number
  orderItemId: string
  quantity: number
  refundAmount: string
  condition: SupplyType | null
  isRestocked: boolean
  createdAt: string
  updatedAt: string
  orderItem: CustomerOrderItem | null
}
