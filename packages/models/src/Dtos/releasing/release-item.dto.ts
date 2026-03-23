import type { CustomerOrderItem } from './customer-order-item.dto.js'

export interface ReleaseItem {
    id: string
    releaseFormId: string
    orderItemId: number
    quantity: number
    createdAt: string
    updatedAt: string
    orderItem: CustomerOrderItem | null
}
