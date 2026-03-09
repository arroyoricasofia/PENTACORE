import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Warehouse from '#models/warehouse'
import InventorySnapshotItem from '#models/inventory_snapshot_item'
import { InventoryReportTime } from '@pentacore/models'

export default class InventorySnapshot extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare warehouseId: string

  @column.dateTime()
  declare snapshotDate: DateTime

  @column()
  declare time: InventoryReportTime

  @column.dateTime({ autoCreate: true, serializeAs: null })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: null })
  declare updatedAt: DateTime

  @belongsTo(() => Warehouse)
  declare warehouse: BelongsTo<typeof Warehouse>

  @hasMany(() => InventorySnapshotItem, { foreignKey: 'snapshotId' })
  declare items: HasMany<typeof InventorySnapshotItem>
}
