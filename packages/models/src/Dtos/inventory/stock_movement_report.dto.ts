import type { StockMovementTransaction } from '../../enums/stock_movement_transaction.js'
import type { StockMovementReference } from '../../enums/stock_movement_reference.js'
import type { InventoryReportPeriod, InventoryReportWarehouse } from './inventory_report.dto.js'

export interface StockMovementReportTotals {
  totalMovements: number
  totalInbound: number
  totalOutbound: number
  totalReturns: number
  totalTransfersIn: number
  totalTransfersOut: number
  totalAdjustments: number
  netMovementDelta: number
}

export interface StockMovementTypeBreakdownItem {
  transactionType: StockMovementTransaction
  label: string
  count: number
  totalQuantity: number
}

export interface StockMovementCategoryBreakdownItem {
  categoryId: number | null
  categoryName: string
  movementCount: number
  inboundUnits: number
  outboundUnits: number
  netMovement: number
}

export interface StockMovementReportSummaryResponse {
  period: InventoryReportPeriod
  warehouse: InventoryReportWarehouse
  totals: StockMovementReportTotals
  breakdownByType: StockMovementTypeBreakdownItem[]
  categoryBreakdown?: StockMovementCategoryBreakdownItem[]
}

export interface StockMovementLedgerItem {
  id: number
  createdAt: string
  variationId: number
  sku: string
  productName: string
  variationName: string | null
  categoryName: string | null
  warehouseId: string
  warehouseName: string
  transactionType: StockMovementTransaction
  referenceType: StockMovementReference
  referenceId: string
  previousQuantity: number
  quantity: number
  newQuantity: number
}

export interface StockMovementLedgerResponse {
  data: StockMovementLedgerItem[]
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
  totals: StockMovementReportTotals
}
