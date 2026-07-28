import { PurchaseOrder } from '../purchase-order/purchase-order.dto.js'

export interface PurchaseRequisition {
  id: string
  name: string
  warehouseId: string
  supplierId?: string | null
  type?: string | null
  expectedDeliveryDate?: string | null
  createdBy: string
  note: string | null
  status: string
  createdAt: string | null
  updatedAt: string | null
  expectedPallets?: number | null
  pallets?: number | null
  items?: PurchaseRequisitionItem[]
  creator?: { id: string; firstName: string; lastName: string } | null
  warehouse?: { id: string; name: string } | null
  supplier?: { id: string; name: string } | null
  purchaseOrder?: PurchaseOrder | null
}

export interface PurchaseRequisitionItem {
  id: number
  purchaseRequisitionId: string
  variationId: number
  amount: number
  createdAt: string | null
  updatedAt: string | null
  variation?: {
    id: number
    name?: string | null
    sku: string | null
    product?: { id: number; name: string; measurement?: string | null } | null
  } | null
}
