import {WarehouseScope} from "../../enums/warehouse_scope.js";

interface allWarehousesConfig {
    scope: WarehouseScope.ALL
    alert_level: number
    critical_level: number
}

interface specificWarehouseConfig {
    scope: WarehouseScope.SPECIFIC
    warehouseId: string
    alert_level: number
    critical_level: number
}

export interface WarehouseVariationConfigRequest {
    config: allWarehousesConfig | specificWarehouseConfig
}