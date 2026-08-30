export type InventoryReportTimeframePreset =
  | 'today'
  | 'yesterday'
  | 'this_week'
  | 'last_week'
  | 'this_month'
  | 'last_month'
  | 'this_quarter'
  | 'this_year'
  | 'custom'

export interface InventoryReportPeriod {
  preset?: InventoryReportTimeframePreset | string
  startDate: string
  endDate: string
  generatedAt: string
}

export interface InventoryReportWarehouse {
  id: string
  name: string
}

export interface InventoryReportKpis {
  totalBeginningStock: number
  totalInflow: number
  totalReleased: number
  totalTransfersIn: number
  totalTransfersOut: number
  totalReturns: number
  totalDamaged: number
  totalAdjustments: number
  totalEndingStock: number
  totalReserved: number
  totalAvailable: number
}

export interface InventoryReportValuation {
  totalStockCostValue: number
  totalStockRetailValue: number
  releasedGoodsCostValue: number
  damagedLossValue: number
}

export interface DamageBreakdownItem {
  reason: string
  label: string
  quantity: number
  estimatedLoss: number
}

export interface StockStatusDistribution {
  inStock: number
  lowStock: number
  critical: number
  outOfStock: number
}

export interface InventoryReportSummaryResponse {
  period: InventoryReportPeriod
  warehouse: InventoryReportWarehouse
  kpis: InventoryReportKpis
  valuation: InventoryReportValuation
  damageBreakdown: DamageBreakdownItem[]
  stockStatusDistribution: StockStatusDistribution
}

export interface InventoryLedgerItem {
  variationId: number
  sku: string
  productName: string
  variationName: string
  categoryName: string
  subCategoryName?: string | null
  price: number
  buyingPrice: number | null
  beginningStock: number
  inflow: number
  released: number
  returns: number
  damaged: number
  adjustments: number
  endingStock: number
  reserved: number
  available: number
  status: string
}

export interface InventoryLedgerResponse {
  data: InventoryLedgerItem[]
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
  totals: InventoryReportKpis
}
