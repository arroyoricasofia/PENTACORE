import { AdjustmentStatus } from '../../enums/adjustment_status.js'
import type { User } from '../user/user.dto.js'
import type { Warehouse } from '../warehouse/warehouse.dto.js'
import {AdjustmentReason} from "../../enums/adjustment_reason.js";

export interface Adjustment {
    id: string
    name: string
    warehouseId: string
    createdBy: string
    completedBy: string
    warehouseSupervisor: string
    reason: AdjustmentReason
    details: string | null
    status: AdjustmentStatus
    createdAt: string | null
    updatedAt: string | null
    warehouse: Warehouse | null
    creator: User | null
    completer: User | null
    supervisor: User | null
}
