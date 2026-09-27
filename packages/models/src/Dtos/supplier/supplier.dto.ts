import type { Address } from '../address/address.dto.js'
import {PurchaseOrderType} from '../../enums/purchase_order_type.js';

export interface SupplierPerformanceMetrics {
    completedOrdersCount: number
    totalExpectedUnits: number
    avgLeadTimeDays: number
    minLeadTimeDays: number
    maxLeadTimeDays: number
    avgLeadTimeDeviationDays: number
    minDelayDays: number
    maxDelayDays: number
    onTimeDeliveryRate: number
    onTimeOrdersCount: number
    lateOrdersCount: number
    acceptedQualityRate: number
    goodUnitsCount: number
    damagedUnitsCount: number
    semiDamagedUnitsCount: number
    missingUnitsCount: number
}

export interface Supplier {
    id: string
    name: string
    email: string | null
    phoneNumber: string | null
    addressId: number | null
    createdAt: string | null
    updatedAt: string | null
    address: Address | null
    purchaseType: PurchaseOrderType | null
    credit?: number
    metrics?: SupplierPerformanceMetrics | null
}

