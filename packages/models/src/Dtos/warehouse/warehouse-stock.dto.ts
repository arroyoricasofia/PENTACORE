import {InventoryStatus} from "../../enums/inventory_status.js";
import {Warehouse} from "./warehouse.dto.js";

export interface WarehouseStock {
    id: number
    warehouseId: string
    variationId: number
    isActive: boolean
    criticalLevel: number
    lowStockLevel: number
    reserved: number
    good: number
    semiDamaged: number
    damaged: number
    status: InventoryStatus | null
    createdAt: string | null
    updatedAt: string | null
    warehouse: Warehouse | null
}