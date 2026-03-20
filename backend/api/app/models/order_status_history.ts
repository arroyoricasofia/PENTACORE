import { OrderStatusHistorySchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
// @ts-ignore
import ReleaseForm from '#models/release_form'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import CustomerOrder from '#models/customer_order'

export default class OrderStatusHistory extends OrderStatusHistorySchema {
  @belongsTo(() => CustomerOrder, {
    foreignKey: 'order_id',
  })
  declare customerOrder: BelongsTo<typeof CustomerOrder>
}
