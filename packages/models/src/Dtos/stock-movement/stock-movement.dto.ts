import { StockMovementReference } from '../../enums/stock_movement_reference.js'
import { StockMovementTransaction } from '../../enums/stock_movement_transaction.js'
import { SupplyType } from '../../enums/supply_type.js'
import type { Warehouse } from '../warehouse/warehouse.dto.js'

export interface StockMovementVariation {
    id: number
    name: string | null
    sku: string
    productId: number
    product: { id: number; name: string } | null
}

export interface StockMovement {
    id: number
    variationId: number
    warehouseId: string
    supply: SupplyType
    transactionType: StockMovementTransaction
    quantity: number
    previousQuantity: number
    newQuantity: number
    referenceType: StockMovementReference
    referenceId: string
    createdAt: string | null
    variation: StockMovementVariation | null
    warehouse: Warehouse | null
}
