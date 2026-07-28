import {InventoryOrder} from "../inventory-order/inventory-order.dto.js";

export interface PurchaseOrder {
    id: number
    inventoryOrderId: string | null
    supplierId?: string | null
    budgetingId: number
    createdAt: string | null
    updatedAt: string | null
    inventoryOrder: InventoryOrder | null
    supplier?: { id: string; name: string } | null
}