import { Coupon } from '../coupon/coupon.dto.js'

export interface ValueCoupon {
  id: number
  couponId: string
  value: string
  incrementRequired: string | null
  incrementValue: string | null
  createdAt: string | null
  updatedAt: string | null
  coupon?: Coupon | null
}
