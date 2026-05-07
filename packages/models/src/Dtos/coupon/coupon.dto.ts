import { CouponType } from '../../enums/coupon_type.js'
import { PercentageCoupon } from '../percentage-coupon/percentage-coupon.dto.js'
import { ValueCoupon } from '../value-coupon/value-coupon.dto.js'
import { User } from '../user/user.dto.js'
import { Category } from '../category/category.dto.js'
import { Product } from '../product/product.dto.js'

export interface Coupon {
  id: string
  couponType: CouponType
  code: string
  name: string | null
  validityStart: string | null
  validityEnd: string | null
  minimumPurchaseAmount: string
  maximumDiscount: string | null
  status: string
  redemptionPerUser: boolean
  totalRedemptionsAllowed: boolean
  totalRedemptionsLimit: number | null
  isPrivate: boolean
  createdAt: string | null
  updatedAt: string | null
  percentageCoupon?: PercentageCoupon | null
  valueCoupon?: ValueCoupon | null
  customers?: User[] | null
  categories?: Category[] | null
  products?: Product[] | null
}
