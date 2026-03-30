import { WarehouseReleaseQueueStatus } from '../../enums/warehouse_release_queue_status.js'

export interface WarehouseReleaseQueueDto {
    id: number
    warehouseId: string
    customerOrderTrackingId: number
    customerName?: string
    trackingId?: string
    status: WarehouseReleaseQueueStatus
    position: number
    startedAt: string | null
    completedAt: string | null
    createdAt: string
    updatedAt: string
}
