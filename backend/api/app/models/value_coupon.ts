import { ValueCouponSchema } from '#database/schema'
import Coupon from '#models/coupon'
import { hasOne } from '@adonisjs/lucid/orm'
import type { HasOne } from '@adonisjs/lucid/types/relations'

export default class ValueCoupon extends ValueCouponSchema {
  @hasOne(() => Coupon)
  declare coupon: HasOne<typeof Coupon>
}
