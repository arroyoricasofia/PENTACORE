import type { Warehouse } from '../warehouse/warehouse.dto.js'
import type { CustomerOrderStatus } from '../../enums/customer_order_status.js'
import type { User } from '../user/user.dto.js'
import type { CustomerOrderItem } from './customer-order-item.dto.js'
import type { ReleaseForm } from './release-form.dto.js'
import type { WarehouseReleaseQueueDto } from './warehouse-release-queue.dto.js'
import type { OrderStatusHistory } from './order-status-history.dto.js'

export interface CustomerOrder {
    id: string
    trackingIdNumber: number
    trackingId: string
    status: CustomerOrderStatus | null
    warehouseId: string | null
    customerPhone: string | null
    customerEmail: string | null
    shippingAddress: string | null
    shippingMethod: string | null
    subtotal: string
    discountTotal: string
    totalAmount: string
    shippingAmount: string
    couponCode: string | null
    customerCouponId: string | null
    createdAt: string
    updatedAt: string
    items: CustomerOrderItem[] | null
    warehouse: Warehouse | null
    customer: User | null
    releaseForms: ReleaseForm[] | null
    queue: WarehouseReleaseQueueDto[] | null
    statusHistory: OrderStatusHistory[] | null
}
