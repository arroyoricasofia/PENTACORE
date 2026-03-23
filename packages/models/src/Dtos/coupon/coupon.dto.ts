import { CouponType } from '../../enums/coupon_type.js'
import { PercentageCoupon } from '../percentage-coupon/percentage-coupon.dto.js'
import { ValueCoupon } from '../value-coupon/value-coupon.dto.js'
import { User } from '../user/user.dto.js'

export interface Coupon {
  id: string
  couponType: CouponType
  code: string
  name: string | null
  validityStart: string
  validityEnd: string
  minimumPurchaseAmount: string
  maximumDiscount: string | null
  createdAt: string | null
  updatedAt: string | null
  percentageCoupon?: PercentageCoupon | null
  valueCoupon?: ValueCoupon | null
  customers?: User[] | null
}
