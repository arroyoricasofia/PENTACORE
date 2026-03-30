import { CouponSchema } from '#database/schema'
import { beforeCreate, hasOne, manyToMany } from '@adonisjs/lucid/orm'
import type { HasOne, ManyToMany } from '@adonisjs/lucid/types/relations'
import User from '#models/user'
import PercentageCoupon from '#models/percentage_coupon'
import ValueCoupon from '#models/value_coupon'
import Event from '#models/event'
import { randomUUID } from 'node:crypto'

export default class Coupon extends CouponSchema {
  @beforeCreate()
  static assignUuid(coupon: Coupon) {
    coupon.id = randomUUID()
  }

  @manyToMany(() => User, {
    pivotTable: 'customer_coupons',
    localKey: 'id',
    pivotForeignKey: 'coupon_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'customer_id',
    pivotTimestamps: true,
  })
  declare customers: ManyToMany<typeof User>

  @manyToMany(() => Event, {
    pivotTable: 'event_coupons',
    localKey: 'id',
    pivotForeignKey: 'coupon_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'event_id',
    pivotTimestamps: true,
  })
  declare events: ManyToMany<typeof Event>

  @hasOne(() => PercentageCoupon)
  declare percentageCoupon: HasOne<typeof PercentageCoupon>

  @hasOne(() => ValueCoupon)
  declare valueCoupon: HasOne<typeof ValueCoupon>
}
