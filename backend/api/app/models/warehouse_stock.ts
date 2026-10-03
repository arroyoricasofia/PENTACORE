import { DateTime } from 'luxon'
import {
  BaseModel,
  belongsTo,
  column,
  hasMany,
  computed,
  afterSave,
  afterDelete,
} from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Warehouse from '#models/warehouse'
import Variation from '#models/variation'
import { InventoryStatus, SupplyType, ProductType } from '@pentacore/models'
import PhysicalCountReportItem from '#models/physical_count_report_item'
import WarehouseStockBatch from '#models/warehouse_stock_batch'
import { PortalBadgesService } from '#services/portal_badges_service'

export default class WarehouseStock extends BaseModel {
  @afterSave()
  @afterDelete()
  static async onWarehouseStockChange() {
    void PortalBadgesService.invalidate()
  }

  @column({ isPrimary: true })
  declare id: number

  @column()
  declare warehouseId: string

  @column()
  declare isActive: boolean

  @column()
  declare variationId: number

  @column()
  declare criticalLevel: number

  @column()
  declare lowStockLevel: number

  @column()
  declare bufferStock: number

  @column()
  declare reserved: number

  @column()
  declare good: number

  @column()
  declare semiDamaged: number

  @column()
  declare damaged: number

  @column.dateTime({ autoCreate: true, serializeAs: null })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: null })
  declare updatedAt: DateTime

  @belongsTo(() => Warehouse)
  declare warehouse: BelongsTo<typeof Warehouse>

  @belongsTo(() => Variation)
  declare variation: BelongsTo<typeof Variation>

  getQuantity(supplyType: SupplyType): number {
    const propertyMap: Record<SupplyType, keyof this> = {
      [SupplyType.GOOD]: 'good',
      [SupplyType.SEMI_DAMAGED]: 'semiDamaged',
      [SupplyType.DAMAGED]: 'damaged',
    }

    const property = propertyMap[supplyType]
    return this[property] as number
  }

  setQuantity(supplyType: SupplyType, quantity: number): void {
    const propertyMap: Record<SupplyType, keyof this> = {
      [SupplyType.GOOD]: 'good',
      [SupplyType.SEMI_DAMAGED]: 'semiDamaged',
      [SupplyType.DAMAGED]: 'damaged',
    }

    const property = propertyMap[supplyType]
    ;(this[property] as number) = quantity
  }

  @computed()
  get status(): InventoryStatus {
    const total = this.good + this.semiDamaged + this.damaged
    const available = total - this.reserved

    if (!this.isActive) {
      return InventoryStatus.UNAVAILABLE
    }
    if (available < 0) {
      return InventoryStatus.BACKORDER
    }
    if (this.variation?.product?.type === ProductType.SLOW) {
      return InventoryStatus.SLOW_MOVING
    }
    if (available === 0) {
      return InventoryStatus.OUT_OF_STOCK
    }
    if (available <= this.criticalLevel) {
      return InventoryStatus.CRITICAL
    }
    if (available <= this.lowStockLevel) {
      return InventoryStatus.LOW_STOCK
    }
    return InventoryStatus.IN_STOCK
  }

  @computed()
  get supplierStocks(): number {
    return Number(this.$extras.supplierStocks ?? this.$extras.supplier_stocks ?? 0)
  }

  @computed()
  get hasMovementToday(): boolean {
    return Boolean(this.$extras.hasMovementToday ?? this.$extras.has_movement_today ?? false)
  }

  @computed()
  get lastMovementAt(): string | null {
    const val = this.$extras.lastMovementAt ?? this.$extras.last_movement_at
    if (!val) return null
    return val instanceof Date ? val.toISOString() : String(val)
  }

  @computed()
  get movementCountToday(): number {
    return Number(this.$extras.movementCountToday ?? this.$extras.movement_count_today ?? 0)
  }

  @computed()
  get netChangeToday(): number {
    return Number(this.$extras.netChangeToday ?? this.$extras.net_change_today ?? 0)
  }

  @computed()
  get startOfDayGood(): number {
    const val = this.$extras.startOfDayGood ?? this.$extras.start_of_day_good
    return val !== undefined && val !== null ? Number(val) : this.good
  }

  @computed()
  get netChangeDamagedToday(): number {
    return Number(this.$extras.netChangeDamagedToday ?? this.$extras.net_change_damaged_today ?? 0)
  }

  @computed()
  get startOfDayDamaged(): number {
    const val = this.$extras.startOfDayDamaged ?? this.$extras.start_of_day_damaged
    return val !== undefined && val !== null ? Number(val) : this.damaged
  }

  @computed()
  get netChangeSemiDamagedToday(): number {
    return Number(
      this.$extras.netChangeSemiDamagedToday ?? this.$extras.net_change_semi_damaged_today ?? 0
    )
  }

  @computed()
  get startOfDaySemiDamaged(): number {
    const val = this.$extras.startOfDaySemiDamaged ?? this.$extras.start_of_day_semi_damaged
    return val !== undefined && val !== null ? Number(val) : this.semiDamaged
  }

  @hasMany(() => PhysicalCountReportItem)
  declare PhysicalCountReportItems: HasMany<typeof PhysicalCountReportItem>

  @hasMany(() => WarehouseStockBatch)
  declare batches: HasMany<typeof WarehouseStockBatch>
}
