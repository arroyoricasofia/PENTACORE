import type { Variation } from '../variation/variation.dto.js'
import type { User } from '../user/user.dto.js'
import type { Meta } from '../shared/meta.dto.js'
import type { CustomerProductDiscountStatus } from '../../enums/customer_product_discount_status.js'

export interface CustomerProductDiscount {
  userId: string
  variationId: number
  price: number
  adjustedPrice: number | null
  status: CustomerProductDiscountStatus
  createdAt: string | null
  updatedAt: string | null
  variation?: Variation | null
  user?: User | null
}

export interface CustomerProductDiscountSnapshot {
  userId: string
  variationId: number
  price: number
  adjustedPrice: number | null
  status: CustomerProductDiscountStatus
  createdAt: string | null
  updatedAt: string | null
}

export interface CustomerProductDiscountIndexRow {
  id: number
  name: string
  sku: string
  defaultPrice: number
  productId: number
  product: { id: number; name: string } | null
  customerProductDiscount: CustomerProductDiscountSnapshot | null
}

export interface CustomerProductDiscountIndexResponse {
  data: CustomerProductDiscountIndexRow[]
  meta: Meta
}
