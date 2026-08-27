import type { Warehouse } from '../warehouse/warehouse.dto.js'
import type { CustomerOrderStatus } from '../../enums/customer_order_status.js'
import type { User } from '../user/user.dto.js'
import type { CustomerOrderItem } from './customer-order-item.dto.js'
import type { ReleaseForm } from './release-form.dto.js'
import type { WarehouseReleaseQueueDto } from './warehouse-release-queue.dto.js'
import type { PaymentApproval } from '../payment-approval/payment-approval.dto.js'

export interface CustomerOrder {
    id: string
    trackingIdNumber: number
    trackingId: string
    status: CustomerOrderStatus | null
    latestStatus?: CustomerOrderStatus | string | null
    subtotal?: string
    discountTotal?: string
    shippingAmount?: string
    vatAmount?: string
    totalAmount?: string
    statusHistory?: { status: string; createdAt: string }[]
    warehouseId: string | null
    customerPhone: string | null
    customerEmail: string | null
    shippingAddress: string | null
    shippingMethod: string | null
    couponCode: string | null
    customerCouponId: string | null
    createdAt: string
    updatedAt: string
    items: CustomerOrderItem[] | null
    warehouse: Warehouse | null
    customer: User | null
    agentId?: string | null
    agent?: User | null
    releaseForms: ReleaseForm[] | null
    queue: WarehouseReleaseQueueDto[] | null
    paymentApprovals?: PaymentApproval[] | { status: string; createdAt: string; metadata?: any }[] | null
    paymentUrl?: string | null
    payment_url?: string | null
    paymentMethodType?: string | null
    channelCode?: string | null
    isPaymentApproved?: boolean
    xenditId?: string | null
}
