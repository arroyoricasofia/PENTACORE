import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import { StockMovementReference, StockMovementTransaction, SupplyType } from '@pentacore/models'
import Variation from '#models/variation'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Warehouse from '#models/warehouse'

export default class StockMovement extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare variationId: number

  @column()
  declare warehouseId: string

  @column()
  declare supply: SupplyType

  @column()
  declare transactionType: StockMovementTransaction

  @column()
  declare quantity: number

  @column()
  declare previousQuantity: number

  @column()
  declare newQuantity: number

  @column()
  declare referenceType: StockMovementReference

  @column()
  declare referenceId: string

  @column.dateTime({ autoCreate: true, serializeAs: null })
  declare createdAt: DateTime

  @belongsTo(() => Variation)
  declare variation: BelongsTo<typeof Variation>

  @belongsTo(() => Warehouse)
  declare warehouse: BelongsTo<typeof Warehouse>
}
