import { SupplyType } from '../../enums/supply_type.js'
import type { Variation } from '../variation/variation.dto.js'

export interface CustomerOrderItem {
    id: number
    customerOrderId: string
    variationId: number
    supply: SupplyType
    quantity: number
    unitPrice: string
    subtotal: string
    totalAmount: string
    releasedQuantity: number
    createdAt: string
    updatedAt: string
    variation: Variation | null
}
