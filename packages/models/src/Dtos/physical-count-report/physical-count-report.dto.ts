import { PhysicalCountReportStatus } from '../../enums/physical_count_report_status.js'
import type { User } from '../user/user.dto.js'
import {PhysicalCountReportItem} from "./physical-count-report-item.dto.js";
import {PhysicalCountVariance} from "./physical-count-variance.dto.js";

export interface PhysicalCountReport {
    id: string
    warehouseId: string
    createdBy: string
    countedBy: string
    note: string
    status: PhysicalCountReportStatus
    date: string
    openingTime: string
    closingTime: string
    createdAt: string | null
    creator: User | null
    counter: User | null
    items: PhysicalCountReportItem[] | null
    variances: PhysicalCountVariance[] | null
}
