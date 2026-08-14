import type { Address } from '../address/address.dto.js'
import {WarehousePrice} from "../shared/warehouse_price.dto.js";

export interface Warehouse {
    id: string
    name: string
    addressId: string
    isActive: boolean
    isDefault: boolean
    createdAt: string | null
    updatedAt: string | null
    address: Address | null
    releases_count?: number
    prices: WarehousePrice[] | null
}
