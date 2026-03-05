import {InventoryOrder} from "../inventory-order/inventory-order.dto.js";

export interface PurchaseOrder {
    id: number
    inventoryOrderId: string
    supplierId: string
    budgetingId: number
    createdAt: string | null
    updatedAt: string | null
    inventoryOrder: InventoryOrder | null
}