import {InventoryReportTime} from "../../enums/inventory_report_time.js";

export interface PhysicalCountReportItem {
    id: number
    reportId: string
    variationId: number
    time: InventoryReportTime
    good: number
    semiDamaged: number
    damaged: number
    createdAt: string | null
    updatedAt: string | null
}