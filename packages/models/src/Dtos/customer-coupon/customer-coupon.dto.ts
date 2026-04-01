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
  code: string
  couponType: string
  discount: string
  minimumPurchaseAmount: string
  validityEnd: string
  isPercentage: boolean
}
