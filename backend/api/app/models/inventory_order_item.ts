import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import { SupplyType } from '@pentacore/models'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Variation from '#models/variation'
import InventoryOrder from '#models/inventory_order'

export default class InventoryOrderItem extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare inventoryOrderId: string

  @column()
  declare variationId: number

  @column()
  declare expectedAmount: number

  @column()
  declare supply: SupplyType

  @column()
  declare received: number

  @column()
  declare receivedDamaged: number

  @column()
  declare receivedSemiDamaged: number

  @column.dateTime({ autoCreate: true, serializeAs: null })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: null })
  declare updatedAt: DateTime

  @belongsTo(() => Variation)
  declare variation: BelongsTo<typeof Variation>

  @belongsTo(() => InventoryOrder, { foreignKey: 'inventoryOrderId' })
  declare inventoryOrder: BelongsTo<typeof InventoryOrder>
}
