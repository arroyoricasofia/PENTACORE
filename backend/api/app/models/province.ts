import { BaseModel, column, belongsTo, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import City from '#models/city'
import Address from '#models/address'

export default class Province extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare cityId: number

  @column()
  declare provinceName: string

  @column()
  declare postalCode: string

  @belongsTo(() => City)
  declare city: BelongsTo<typeof City>

  @hasMany(() => Address)
  declare addresses: HasMany<typeof Address>
}
