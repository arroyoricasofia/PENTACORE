import { DateTime } from 'luxon'
import { BaseModel, column, belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Variation from '#models/variation'
import Warehouse from '#models/warehouse'

export default class WarehousePrice extends BaseModel {
  @column({ isPrimary: true })
  declare variationId: number

  @column({ isPrimary: true })
  declare warehouseId: string

  @column({
    consume: (value) => Number.parseFloat(value),
  })
  declare price: number

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime

  @belongsTo(() => Variation)
  declare variation: BelongsTo<typeof Variation>

  @belongsTo(() => Warehouse)
  declare warehouse: BelongsTo<typeof Warehouse>
}
