import { CustomerOrderReleaseStatus } from '../../enums/customer_order_release_status.js'
import type { User } from '../user/user.dto.js'
import type { CustomerOrder } from './customer-order.dto.js'
import type { ReleaseItem } from './release-item.dto.js'

export interface ReleaseForm {
    id: string
    orderId: string | null
    status: CustomerOrderReleaseStatus
    releaseNumber: number
    warehouseId: string | null
    releasedBy: string
    checkedBy: string | null
    notes: string | null
    createdAt: string
    updatedAt: string
    customerOrder: CustomerOrder | null
    releaser: User | null
    checker: User | null
    items: ReleaseItem[] | null
}
