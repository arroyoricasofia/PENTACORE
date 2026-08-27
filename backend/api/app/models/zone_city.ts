import { DateTime } from 'luxon'
import { BaseModel, column, belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import ShippingZone from '#models/shipping_zone'
import PsgcCityMunicipality from '#models/psgc_city_municipality'

export default class ZoneCity extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column({ serializeAs: 'zoneId' })
  declare zoneId: number

  @column({ serializeAs: 'cityCode' })
  declare cityCode: string

  @column.dateTime({ autoCreate: true, serializeAs: null })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: null })
  declare updatedAt: DateTime

  @belongsTo(() => ShippingZone, { foreignKey: 'zoneId' })
  declare zone: BelongsTo<typeof ShippingZone>

  @belongsTo(() => PsgcCityMunicipality, { foreignKey: 'cityCode', localKey: 'code' })
  declare city: BelongsTo<typeof PsgcCityMunicipality>
}
