import type { Meta } from '../shared/meta.dto.js'

export interface UndeliveredPurchaseOrderItemVariation {
  id: number
  name: string
  sku: string
  product: { id: number; name: string } | null
}

export interface UndeliveredPurchaseOrderItem {
  id: number
  supplierId: string
  variationId: number
  /** Positive = supplier still owes units. Negative = supplier over-delivered. */
  quantity: number
  variation: UndeliveredPurchaseOrderItemVariation | null
}

export interface UndeliveredPurchaseOrderItemsResponse {
  data: UndeliveredPurchaseOrderItem[]
  meta: Meta
}
