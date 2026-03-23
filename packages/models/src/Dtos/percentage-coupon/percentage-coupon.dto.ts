import { Coupon } from '../coupon/coupon.dto.js'

export interface PercentageCoupon {
  id: number
  couponId: string
  percentage: string
  createdAt: string | null
  updatedAt: string | null
  coupon?: Coupon | null
}
