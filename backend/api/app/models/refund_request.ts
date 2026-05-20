import { RefundRequestSchema } from '#database/schema'
import CustomerOrder from '#models/customer_order'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import { belongsTo, hasMany, column } from '@adonisjs/lucid/orm'
import RefundRequestItem from '#models/refund_request_item'
import User from '#models/user'

export default class RefundRequest extends RefundRequestSchema {
  @column({
    prepare: (value) => (value ? JSON.stringify(value) : null),
    consume: (value) => (typeof value === 'string' ? JSON.parse(value) : value),
  })
  declare images: string[] | null

  @belongsTo(() => CustomerOrder, {
    foreignKey: 'orderId',
  })
  declare order: BelongsTo<typeof CustomerOrder>

  @belongsTo(() => User, {
    foreignKey: 'customerId',
  })
  declare customer: BelongsTo<typeof User>

  @belongsTo(() => User, {
    foreignKey: 'reviewedBy',
  })
  declare reviewer: BelongsTo<typeof User>

  @hasMany(() => RefundRequestItem, {
    foreignKey: 'refundRequestId',
  })
  declare items: HasMany<typeof RefundRequestItem>
}
