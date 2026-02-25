import { BaseModel, column, hasMany, hasManyThrough } from '@adonisjs/lucid/orm'
import Address from '#models/address'
import type { HasMany, HasManyThrough } from '@adonisjs/lucid/types/relations'
import City from '#models/city'
import Province from '#models/province'

export default class Country extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare countryCode: string

  @column()
  declare name: string

  @column()
  declare officialName: string | null

  @column({ columnName: 'phone-prefix' })
  declare phonePrefix: string

  @column()
  declare currency: string

  @hasMany(() => Address)
  declare addresses: HasMany<typeof Address>

  @hasMany(() => City)
  declare cities: HasMany<typeof City>

  @hasManyThrough([() => Province, () => City])
  declare posts: HasManyThrough<typeof Province>
}
