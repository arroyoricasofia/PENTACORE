import type {Warehouse} from "../warehouse/warehouse.dto.js";

export interface TransferOrder {
    id: number
    inventoryOrderId: string
    fromWarehouseId: string
    createdAt: string | null
    updatedAt: string | null
    fromWarehouse: Warehouse | null
}