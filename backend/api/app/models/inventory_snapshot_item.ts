import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import InventorySnapshot from '#models/inventory_snapshot'
import Variation from '#models/variation'

export default class InventorySnapshotItem extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare snapshotId: number

  @column()
  declare variationId: number

  @column()
  declare good: number

  @column()
  declare semiDamaged: number

  @column()
  declare damaged: number

  @column()
  declare reserved: number

  @column()
  declare criticalLevel: number

  @column()
  declare lowStockLevel: number

  @column()
  declare isActive: boolean

  @column.dateTime({ autoCreate: true, serializeAs: null })
  declare createdAt: DateTime

  @belongsTo(() => InventorySnapshot, { foreignKey: 'snapshotId' })
  declare snapshot: BelongsTo<typeof InventorySnapshot>

  @belongsTo(() => Variation)
  declare variation: BelongsTo<typeof Variation>
}
