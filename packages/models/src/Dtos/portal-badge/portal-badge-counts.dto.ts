export interface WarehouseBadgeCounts {
  releasing: number
  receiving: number
  ordering: number
  adjustments: number
  discrepancies: number
  criticalStock: number
  lowStock: number
  forecastCriticalStockout: number
  forecastHighStockout: number
  forecastOverstock: number
  actionableOrders: number
  _total: number
}

export interface PortalBadgeCountsDto {
  inventory: {
    releasing: number
    receiving: number
    ordering: number
    adjustments: number
    discrepancies: number
    criticalStock: number
    lowStock: number
    _total: number
  }
  forecast: {
    criticalStockout: number
    highStockout: number
    overstock: number
    _total: number
  }
  store: {
    paymentApprovals: number
    requests: number
    orders: number
    customers: number
    _total: number
  }
  communication: {
    chat: number
    _total: number
  }
  totals: {
    all: number
  }
  byWarehouse: Record<string, WarehouseBadgeCounts>
}

