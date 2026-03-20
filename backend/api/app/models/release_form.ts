import { ReleaseFormSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import CustomerOrder from '#models/customer_order'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Warehouse from '#models/warehouse'

export default class ReleaseForm extends ReleaseFormSchema {
  @belongsTo(() => CustomerOrder, {
    foreignKey: 'order_id',
  })
  declare customerOrder: BelongsTo<typeof CustomerOrder>

  @belongsTo(() => Warehouse)
  declare warehouse: BelongsTo<typeof Warehouse>
}
