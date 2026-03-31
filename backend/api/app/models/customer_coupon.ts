import { CustomerCouponSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import User from '#models/user'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Coupon from '#models/coupon'

export default class CustomerCoupon extends CustomerCouponSchema {
  @belongsTo(() => User, {
    foreignKey: 'customerId',
  })
  declare user: BelongsTo<typeof User>

  @belongsTo(() => Coupon, {
    foreignKey: 'couponId',
  })
  declare coupon: BelongsTo<typeof Coupon>
}
