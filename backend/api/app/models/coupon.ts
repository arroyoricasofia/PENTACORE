import { CouponSchema } from '#database/schema'
import { hasMany, manyToMany } from '@adonisjs/lucid/orm'
import type { HasMany, ManyToMany } from '@adonisjs/lucid/types/relations'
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

  @hasMany(() => PercentageCoupon)
  declare percentageCoupons: HasMany<typeof PercentageCoupon>

  @hasMany(() => ValueCoupon)
  declare valueCoupons: HasMany<typeof ValueCoupon>
}
