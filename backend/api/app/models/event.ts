import { EventSchema } from '#database/schema'
import { beforeCreate, manyToMany } from '@adonisjs/lucid/orm'
import type { ManyToMany } from '@adonisjs/lucid/types/relations'
import Coupon from '#models/coupon'
import { randomUUID } from 'node:crypto'

export default class Event extends EventSchema {
  @beforeCreate()
  static assignUuid(event: Event) {
    event.id = randomUUID()
  }

  @manyToMany(() => Coupon, {
    pivotTable: 'event_coupons',
    localKey: 'id',
    pivotForeignKey: 'event_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'coupon_id',
    pivotTimestamps: true,
  })
  declare coupons: ManyToMany<typeof Coupon>
}
