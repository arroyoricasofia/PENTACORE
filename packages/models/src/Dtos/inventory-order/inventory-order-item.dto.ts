import {SupplyType} from "../../enums/supply_type.js";
import {InventoryOrder} from "./inventory-order.dto.js";

export interface InventoryOrderItem {
    id: number
    inventoryOrderId: string
    variationId: number
    expectedAmount: number
    amount?: number
    supply: SupplyType
    received: number
    receivedDamaged: number
    receivedSemiDamaged: number
    createdAt: string | null
    updatedAt: string | null
    inventoryOrder: InventoryOrder | null
}