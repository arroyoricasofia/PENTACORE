import { BaseModel, column, hasMany } from '@adonisjs/lucid/orm'
import Address from '#models/address'
import type { HasMany } from '@adonisjs/lucid/types/relations'
import City from '#models/city'

export default class Country extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare countryCode: string

  @column()
  declare name: string

  @column()
  declare officialName: string | null

  @column()
  declare phonePrefix: string

  @column()
  declare currency: string

  @hasMany(() => Address)
  declare addresses: HasMany<typeof Address>

  @hasMany(() => City)
  declare cities: HasMany<typeof City>
}
