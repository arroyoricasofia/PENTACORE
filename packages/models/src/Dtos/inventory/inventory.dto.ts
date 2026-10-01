import { InventoryStatus } from '../../enums/inventory_status.js'
import type { Warehouse } from '../warehouse/warehouse.dto.js'
import type { Variation } from '../variation/variation.dto.js'
import {InventoryBatch} from "./inventory-batch.dto.js";

export interface Inventory {
    id: number
    warehouseId: string
    variationId: number
    isActive: boolean
    criticalLevel: number
    lowStockLevel: number
    bufferStock: number
    reserved: number
    good: number
    semiDamaged: number
    damaged: number
    status: InventoryStatus | null
    createdAt: string | null
    updatedAt: string | null
    warehouse: Warehouse | null
    variation: Variation | null
    batches: InventoryBatch[] | null
    supplierStocks?: number | null
    hasMovementToday?: boolean
    lastMovementAt?: string | null
    movementCountToday?: number
    hasMovementOnDate?: boolean
    lastMovementOnDateAt?: string | null
    movementCountOnDate?: number
    startOfDayGood?: number
    netChangeToday?: number
    startOfDateGood?: number
    netChangeOnDate?: number
    startOfDayDamaged?: number
    netChangeDamagedToday?: number
    startOfDateDamaged?: number
    netChangeDamagedOnDate?: number
    startOfDaySemiDamaged?: number
    netChangeSemiDamagedToday?: number
    startOfDateSemiDamaged?: number
    netChangeSemiDamagedOnDate?: number
}
