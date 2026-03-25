import { RefundRequestSchema } from '#database/schema'
import CustomerOrder from '#models/customer_order'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import { belongsTo, hasMany } from '@adonisjs/lucid/orm'
import RefundRequestItem from '#models/refund_request_item'
import User from '#models/user'

export default class RefundRequest extends RefundRequestSchema {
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
