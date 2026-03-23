import { CouponSchema } from '#database/schema'
import { hasOne, manyToMany } from '@adonisjs/lucid/orm'
import type { HasOne, ManyToMany } from '@adonisjs/lucid/types/relations'
import User from '#models/user'
import PercentageCoupon from '#models/percentage_coupon'
import ValueCoupon from '#models/value_coupon'

export default class Coupon extends CouponSchema {
  @manyToMany(() => User, {
    pivotTable: 'customer_coupons',
    localKey: 'id',
    pivotForeignKey: 'coupon_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'user_id',
    pivotTimestamps: true,
  })
  declare customers: ManyToMany<typeof User>

  @hasOne(() => PercentageCoupon)
  declare percentageCoupon: HasOne<typeof PercentageCoupon>

  @hasOne(() => ValueCoupon)
  declare valueCoupon: HasOne<typeof ValueCoupon>
}
