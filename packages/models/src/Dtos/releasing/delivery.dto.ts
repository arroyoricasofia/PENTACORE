import type { DeliveryStatus } from '../../enums/delivery_status.js'
import type { FileDto } from '../shared/file.dto.js'

export interface Delivery {
    id: number
    releaseId: string
    status: DeliveryStatus
    note: string | null
    plate?: string | null
    courier?: string | null
    createdAt: string
    updatedAt: string
    images?: FileDto[] | null
    videos?: FileDto[] | null
}

