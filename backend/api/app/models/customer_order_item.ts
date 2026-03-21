import { CustomerOrderItemSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import CustomerOrder from '#models/customer_order'
import Variation from '#models/variation'

export default class CustomerOrderItem extends CustomerOrderItemSchema {
  @belongsTo(() => CustomerOrder)
  declare customerOrder: BelongsTo<typeof CustomerOrder>

  @belongsTo(() => Variation)
  declare variation: BelongsTo<typeof Variation>
}
