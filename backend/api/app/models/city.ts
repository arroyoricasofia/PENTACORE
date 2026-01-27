import { BaseModel, column, belongsTo, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Country from '#models/country'
import Address from '#models/address'
import Province from '#models/province'

export default class City extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare countryId: number

  @column()
  declare cityName: string

  @belongsTo(() => Country)
  declare country: BelongsTo<typeof Country>

  @hasMany(() => Address)
  declare addresses: HasMany<typeof Address>

  @hasMany(() => Province)
  declare provinces: HasMany<typeof Province>
}
