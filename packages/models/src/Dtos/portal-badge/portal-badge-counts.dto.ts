export interface WarehouseBadgeCounts {
  releasing: number
  receiving: number
  ordering: number
  adjustments: number
  discrepancies: number
  criticalStock: number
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
