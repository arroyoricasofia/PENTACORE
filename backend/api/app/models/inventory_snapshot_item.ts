import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column, computed } from '@adonisjs/lucid/orm'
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

  @computed()
  get hasMovementOnDate(): boolean {
    return Boolean(this.$extras.hasMovementOnDate ?? this.$extras.has_movement_on_date ?? false)
  }

  @computed()
  get lastMovementOnDateAt(): string | null {
    const val = this.$extras.lastMovementOnDateAt ?? this.$extras.last_movement_on_date_at
    if (!val) return null
    return val instanceof Date ? val.toISOString() : String(val)
  }

  @computed()
  get movementCountOnDate(): number {
    return Number(this.$extras.movementCountOnDate ?? this.$extras.movement_count_on_date ?? 0)
  }

  @computed()
  get netChangeOnDate(): number {
    return Number(this.$extras.netChangeOnDate ?? this.$extras.net_change_on_date ?? 0)
  }

  @computed()
  get startOfDateGood(): number {
    const val = this.$extras.startOfDateGood ?? this.$extras.start_of_date_good
    return val !== undefined && val !== null ? Number(val) : this.good
  }

  @computed()
  get netChangeDamagedOnDate(): number {
    return Number(
      this.$extras.netChangeDamagedOnDate ?? this.$extras.net_change_damaged_on_date ?? 0
    )
  }

  @computed()
  get startOfDateDamaged(): number {
    const val = this.$extras.startOfDateDamaged ?? this.$extras.start_of_date_damaged
    return val !== undefined && val !== null ? Number(val) : this.damaged
  }

  @computed()
  get netChangeSemiDamagedOnDate(): number {
    return Number(
      this.$extras.netChangeSemiDamagedOnDate ?? this.$extras.net_change_semi_damaged_on_date ?? 0
    )
  }

  @computed()
  get startOfDateSemiDamaged(): number {
    const val = this.$extras.startOfDateSemiDamaged ?? this.$extras.start_of_date_semi_damaged
    return val !== undefined && val !== null ? Number(val) : this.semiDamaged
  }
}
