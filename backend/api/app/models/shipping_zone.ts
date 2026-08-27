import { DateTime } from 'luxon'
import { BaseModel, column, hasMany, manyToMany } from '@adonisjs/lucid/orm'
import type { HasMany, ManyToMany } from '@adonisjs/lucid/types/relations'
import ShippingRate from '#models/shipping_rate'
import ZoneCity from '#models/zone_city'
import PsgcCityMunicipality from '#models/psgc_city_municipality'

export default class ShippingZone extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare name: string

  @column({ serializeAs: 'isActive' })
  declare isActive: boolean

  @column({ serializeAs: 'isDefault' })
  declare isDefault: boolean

  @column.dateTime({ autoCreate: true, serializeAs: null })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: null })
  declare updatedAt: DateTime

  @hasMany(() => ShippingRate, { foreignKey: 'zoneId' })
  declare rates: HasMany<typeof ShippingRate>

  @hasMany(() => ZoneCity, { foreignKey: 'zoneId' })
  declare zoneCities: HasMany<typeof ZoneCity>

  @manyToMany(() => PsgcCityMunicipality, {
    pivotTable: 'zone_cities',
    localKey: 'id',
    pivotForeignKey: 'zone_id',
    relatedKey: 'code',
    pivotRelatedForeignKey: 'city_code',
  })
  declare cities: ManyToMany<typeof PsgcCityMunicipality>
}
