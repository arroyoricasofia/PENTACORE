import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import ProductVariation from '#models/product_variation'
import Warehouse from '#models/warehouse'

export default class Inventory extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare variationId: number

  @column()
  declare warehouseId: string

  @column()
  declare floor: number

  @column()
  declare criticalStockLevel: number

  @column()
  declare usableSupply: number

  @column()
  declare damaged: number

  @column()
  declare semiDamaged: number

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime

  @belongsTo(() => ProductVariation, { foreignKey: 'variationId' })
  declare variation: BelongsTo<typeof ProductVariation>

  @belongsTo(() => Warehouse, { foreignKey: 'warehouseId' })
  declare warehouse: BelongsTo<typeof Warehouse>
}
