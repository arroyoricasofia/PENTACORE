import { RefundRequestItemSchema } from '#database/schema'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import { belongsTo } from '@adonisjs/lucid/orm'
import RefundRequest from '#models/refund_request'
import CustomerOrderItem from '#models/customer_order_item'

export default class RefundRequestItem extends RefundRequestItemSchema {
  @belongsTo(() => RefundRequest, {
    foreignKey: 'refundRequestId',
  })
  declare refundRequest: BelongsTo<typeof RefundRequest>

  @belongsTo(() => CustomerOrderItem, {
    foreignKey: 'orderItemId',
  })
  declare orderItem: BelongsTo<typeof CustomerOrderItem>
}
