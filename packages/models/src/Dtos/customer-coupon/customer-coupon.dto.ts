import { Category } from '../category/category.dto.js'
import { Product } from '../product/product.dto.js'
import { Coupon } from '../coupon/coupon.dto.js'

export interface CustomerCoupon {
  id: number
  customerId: string
  couponId: string
  isActive: boolean
  expiresAt: string
  createdAt: string | null
  updatedAt: string | null
  orderId: string | null
  discountAmount: string | null
  coupon?: Coupon | null
}
export interface CustomerCouponWithDetails {
  id: string
  customerCouponId: number
  code: string
  couponType: string
  discount: string
  rawDiscountValue: string
  minimumPurchaseAmount: string
  validityEnd: string
  isPercentage: boolean
  maximumDiscount: string | null
  categories?: Category[] | null
  products?: Product[] | null
}
