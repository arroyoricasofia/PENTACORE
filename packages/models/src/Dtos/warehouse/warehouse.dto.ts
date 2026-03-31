import type { Address } from '../address/address.dto.js'

export interface Warehouse {
    id: string
    name: string
    addressId: string
    isActive: boolean
    createdAt: string | null
    updatedAt: string | null
    address: Address | null
    releases_count?: number
}
