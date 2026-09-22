import { InventoryOrderStatus } from '../../enums/inventory_order_status.js'
import { InventoryOrderType } from '../../enums/inventory_order_type.js'
import { ReceivingStatus } from '../../enums/receiving_status.js'
import type { User } from '../user/user.dto.js'
import type { Warehouse } from '../warehouse/warehouse.dto.js'
import {PurchaseOrder} from "../purchase-order/purchase-order.dto.js";
import {TransferOrder} from "../transfer-order/transfer-order.dto.js";
import {InventoryOrderItem} from "./inventory-order-item.dto.js";
import type { RefundRequest } from "../customer-returns/refund-request.dto.js";

export interface InventoryOrder {
    id: string
    type: InventoryOrderType
    status: InventoryOrderStatus
    receivingStatus: ReceivingStatus | null
    name: string
    expectedDeliveryDate: string
    completedAt: string | null
    receivedAt?: string | null
    warehouseId: string
    note: string | null
    createdBy: string
    verifiedBy: string | null
    createdAt: string | null
    updatedAt: string | null
    expectedPallets?: number | null
    expectedContainers?: number | null
    receivedPallets?: number | null
    creator: User | null
    verifier: User | null
    warehouse: Warehouse | null
    staff?: User[] | null
    items: InventoryOrderItem[] | null
    purchaseOrder: PurchaseOrder | null
    transferOrder: TransferOrder | null
    refundRequest?: RefundRequest | null
}


