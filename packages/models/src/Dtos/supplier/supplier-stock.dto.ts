import type { Supplier } from './supplier.dto.js'
import type { User } from '../user/user.dto.js'
import type { Meta } from '../shared/meta.dto.js'

export interface SupplierStock {
  id: string
  variationId: number
  supplierId: string
  status: string
  price: number
  quantityPromised: number | null
  updatedByUserId: string | null
  createdAt: string | null
  updatedAt: string | null
  supplier?: Supplier
  updatedBy?: User
}

export interface SupplierStockCommitmentResponse {
  supplier: Supplier
  status: 'NOT_CONTACTED' | 'CONTACTED' | 'RESPONDED'
  quantityPromised: number | null
  price: number | null
  updatedAt?: string | null
}

export interface SupplierStocksDetailsResponse {
  commitments: SupplierStockCommitmentResponse[]
  lastUpdated: string | null
  lastUpdatedBy: string | null
}

/** Embedded stock snapshot on a variation row returned by the index endpoint */
export interface SupplierStockSnapshot {
  id: string
  status: 'NOT_CONTACTED' | 'CONTACTED' | 'RESPONDED'
  quantityPromised: number | null
  price: number
  updatedAt: string | null
}

/** A single row in the supplier stock index: variation is the primary object */
export interface SupplierStockIndexRow {
  id: number
  name: string | null
  sku: string
  productId: number
  product: { id: number; name: string } | null
  /** Present when a stock record already exists for this supplier; null otherwise */
  supplierStock: SupplierStockSnapshot | null
}

export interface SupplierStockIndexResponse {
  data: SupplierStockIndexRow[]
  meta: Meta
}
