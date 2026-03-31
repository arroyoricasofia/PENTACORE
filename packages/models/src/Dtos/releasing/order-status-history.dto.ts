import { CustomerOrderStatus } from '../../enums/customer_order_status.js'

export interface OrderStatusHistory {
    id: number
    orderId: string
    status: CustomerOrderStatus
    notes: string | null
    createdAt: string
    updatedAt: string
}
