import type { Warehouse } from '../warehouse/warehouse.dto.js'
import type { User } from '../user/user.dto.js'
import type { CustomerOrderItem } from './customer-order-item.dto.js'
import type { ReleaseForm } from './release-form.dto.js'

export interface CustomerOrder {
    id: string
    trackingIdNumber: number
    trackingId: string
    warehouseId: string | null
    customerPhone: string | null
    shippingAddress: string | null
    createdAt: string
    updatedAt: string
    items: CustomerOrderItem[] | null
    warehouse: Warehouse | null
    customer: User | null
    releaseForms: ReleaseForm[] | null
}
