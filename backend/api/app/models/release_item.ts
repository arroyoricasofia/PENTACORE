import { ReleaseItemSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import ReleaseForm from '#models/release_form'
import CustomerOrderItem from '#models/customer_order_item'
import InventoryOrderItem from '#models/inventory_order_item'
import { column } from '@adonisjs/lucid/orm'

export default class ReleaseItem extends ReleaseItemSchema {
  @column()
  declare inventoryOrderItemId: number | null

  @belongsTo(() => ReleaseForm, {
    foreignKey: 'releaseFormId',
  })
  declare releaseForm: BelongsTo<typeof ReleaseForm>

  @belongsTo(() => CustomerOrderItem, {
    foreignKey: 'orderItemId',
  })
  declare orderItem: BelongsTo<typeof CustomerOrderItem>

  @belongsTo(() => InventoryOrderItem, {
    foreignKey: 'inventoryOrderItemId',
  })
  declare inventoryOrderItem: BelongsTo<typeof InventoryOrderItem>
}
