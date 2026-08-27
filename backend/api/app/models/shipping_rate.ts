import { DateTime } from 'luxon'
import { BaseModel, column, belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import { ItemClass } from '@pentacore/models'
import ShippingZone from '#models/shipping_zone'
import Warehouse from '#models/warehouse'

export default class ShippingRate extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column({ serializeAs: 'warehouseId' })
  declare warehouseId: string

  @column({ serializeAs: 'zoneId' })
  declare zoneId: number

  @column()
  declare cost: number

  @column({ serializeAs: 'itemClass' })
  declare itemClass: ItemClass

  @column.dateTime({ autoCreate: true, serializeAs: null })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: null })
  declare updatedAt: DateTime

  @belongsTo(() => Warehouse, { foreignKey: 'warehouseId' })
  declare warehouse: BelongsTo<typeof Warehouse>

  @belongsTo(() => ShippingZone, { foreignKey: 'zoneId' })
  declare zone: BelongsTo<typeof ShippingZone>
}
