import {InventoryOrder} from "../inventory-order/inventory-order.dto.js";
import {PurchaseOrderType} from "../../enums/purchase_order_type.js";

export interface PurchaseOrder {
    id: number
    inventoryOrderId: string | null
    purchaseRequisitionId?: string | null
    supplierId?: string | null
    budgetingId: number
    paid?: boolean
    paidAmount?: number | null
    creditAmount?: number | null
    createdAt: string | null
    updatedAt: string | null
    inventoryOrder: InventoryOrder | null
    supplier?: { id: string; name: string } | null
    type?: PurchaseOrderType | null
}