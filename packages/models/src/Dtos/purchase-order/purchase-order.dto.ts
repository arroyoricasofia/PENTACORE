import {InventoryOrder} from "../inventory-order/inventory-order.dto.js";

export interface PurchaseOrder {
    id: number
    inventoryOrderId: string | null
    supplierId: string
    budgetingId: number
    createdAt: string | null
    updatedAt: string | null
    inventoryOrder: InventoryOrder | null
}