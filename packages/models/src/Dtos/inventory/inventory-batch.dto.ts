import type {Warehouse} from "../warehouse/warehouse.dto.js";

export interface InventoryBatch {
    id: number
    warehouseStockId: number
    supplierId: string | null
    sourceWarehouseId: string | null
    lotNumber: string
    good: number
    semiDamaged: number
    damaged: number
    sourceType: string
    createdAt: string | null
    updatedAt: string | null
    sourceWarehouse: Warehouse | null
}