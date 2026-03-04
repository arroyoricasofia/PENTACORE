import type { Address } from '../address/address.dto.js'

export interface Supplier {
    id: string
    name: string
    email: string | null
    phoneNumber: string | null
    addressId: number | null
    createdAt: string | null
    updatedAt: string | null
    address: Address | null
}
