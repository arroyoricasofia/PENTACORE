import type { User } from '../user/user.dto.js'
import type { CustomerOrder } from './customer-order.dto.js'
import type { ReleaseItem } from './release-item.dto.js'
import type { FileDto } from '../shared/file.dto.js'
import type { Delivery } from './delivery.dto.js'

export interface ReleaseForm {
    id: string
    orderId: string | null
    status: string
    releaseNumber: number
    releaseName: string
    warehouseId: string | null
    releasedBy: string
    checkedBy: string | null
    notes: string | null
    createdAt: string
    images: FileDto[] | null
    customerOrder: CustomerOrder | null
    releaser: User | null
    checker: User | null
    items: ReleaseItem[] | null
    deliveries?: Delivery[] | null
    delivery?: Delivery | null
}


