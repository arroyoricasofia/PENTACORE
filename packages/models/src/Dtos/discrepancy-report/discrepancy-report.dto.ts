import { DiscrepancyReportReason } from '../../enums/discrepancy_report_reason.js'
import { DiscrepancyReportStatus } from '../../enums/discrepancy_report_status.js'
import type { User } from '../user/user.dto.js'
import type { Warehouse } from '../warehouse/warehouse.dto.js'
import type { Variation } from '../variation/variation.dto.js'

export interface DiscrepancyReportItem {
    id: number
    discrepancyReportId: string
    variationId: number
    status: number
    semiDamaged: number
    damaged: number
    sourceSupply: string
    createdAt: string | null
    updatedAt: string | null
    variation?: Variation | null
}

export interface DiscrepancyReport {
    id: string
    inventoryOrderId: string | null
    pallet: number | null
    reason: DiscrepancyReportReason
    warehouseId: string
    description: string | null
    status: DiscrepancyReportStatus
    createdBy: string
    warehouseSupervisor: string
    completedBy: string | null
    remarks: string | null
    createdAt: string | null
    updatedAt: string | null
    warehouse?: Warehouse | null
    creator?: User | null
    completer?: User | null
    supervisor?: User | null
    inventoryOrder?: any | null
    items?: DiscrepancyReportItem[] | null
}

