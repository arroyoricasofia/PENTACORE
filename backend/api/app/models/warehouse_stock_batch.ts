import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import WarehouseStock from '#models/warehouse_stock'
import Supplier from '#models/supplier'
import Warehouse from '#models/warehouse'
import { StockSourceType, SupplyType } from '@pentacore/models'

export default class WarehouseStockBatch extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare warehouseStockId: number

  @column()
  declare supplierId: string | null

  @column()
  declare sourceWarehouseId: string | null

  @column()
  declare lotNumber: string

  @column()
  declare good: number

  @column()
  declare semiDamaged: number

  @column()
  declare damaged: number

  @column()
  declare sourceType: StockSourceType

  @column.dateTime({ autoCreate: true, serializeAs: null })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: null })
  declare updatedAt: DateTime

  @belongsTo(() => WarehouseStock)
  declare warehouseStock: BelongsTo<typeof WarehouseStock>

  @belongsTo(() => Supplier)
  declare supplier: BelongsTo<typeof Supplier>

  @belongsTo(() => Warehouse, { foreignKey: 'sourceWarehouseId' })
  declare sourceWarehouse: BelongsTo<typeof Warehouse>

  getQuantity(supplyType: SupplyType): number {
    const map: Record<SupplyType, keyof this> = {
      [SupplyType.GOOD]: 'good',
      [SupplyType.SEMI_DAMAGED]: 'semiDamaged',
      [SupplyType.DAMAGED]: 'damaged',
    }
    return this[map[supplyType]] as number
  }

  setQuantity(supplyType: SupplyType, quantity: number): void {
    const map: Record<SupplyType, keyof this> = {
      [SupplyType.GOOD]: 'good',
      [SupplyType.SEMI_DAMAGED]: 'semiDamaged',
      [SupplyType.DAMAGED]: 'damaged',
    }
    ;(this[map[supplyType]] as number) = quantity
  }

  get total(): number {
    return this.good + this.semiDamaged + this.damaged
  }
}
