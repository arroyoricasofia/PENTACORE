import { CustomerCouponSchema } from '#database/schema'
import { hasOne } from '@adonisjs/lucid/orm'
import User from '#models/user'
import type { HasOne } from '@adonisjs/lucid/types/relations'
import Coupon from '#models/coupon'

export default class CustomerCoupon extends CustomerCouponSchema {
  @hasOne(() => User)
  declare user: HasOne<typeof User>

  @hasOne(() => Coupon)
  declare coupon: HasOne<typeof Coupon>
}
