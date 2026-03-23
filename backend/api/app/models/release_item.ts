import { ReleaseItemSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import ReleaseForm from '#models/release_form'
import CustomerOrderItem from '#models/customer_order_item'

export default class ReleaseItem extends ReleaseItemSchema {
  @belongsTo(() => ReleaseForm, {
    foreignKey: 'releaseFormId',
  })
  declare releaseForm: BelongsTo<typeof ReleaseForm>

  @belongsTo(() => CustomerOrderItem, {
    foreignKey: 'orderItemId',
  })
  declare orderItem: BelongsTo<typeof CustomerOrderItem>
}
