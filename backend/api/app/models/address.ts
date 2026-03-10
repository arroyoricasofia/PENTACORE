import { DateTime } from 'luxon'
import { BaseModel, column, belongsTo, manyToMany, hasOne } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasOne, ManyToMany } from '@adonisjs/lucid/types/relations'
import Country from '#models/country'
import City from '#models/city'
import Province from '#models/province'
import User from '#models/user'
import Supplier from '#models/supplier'
import Warehouse from '#models/warehouse'

export default class Address extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare addressLine: string

  @column()
  declare countryId: number

  @column()
  declare cityId: number

  @column()
  declare provinceId: number

  @column.dateTime({ autoCreate: true, serializeAs: null })
  declare createdAt: DateTime

  @belongsTo(() => Country)
  declare country: BelongsTo<typeof Country>

  @belongsTo(() => City)
  declare city: BelongsTo<typeof City>

  @belongsTo(() => Province)
  declare province: BelongsTo<typeof Province>

  @manyToMany(() => User, {
    pivotTable: 'user_addresses',
    localKey: 'id',
    pivotForeignKey: 'address_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'user_id',
    pivotColumns: ['address_type'],
    pivotTimestamps: {
      createdAt: true,
      updatedAt: false,
    },
  })
  declare users: ManyToMany<typeof User>

  @hasOne(() => Supplier)
  declare supplier: HasOne<typeof Supplier>

  @hasOne(() => Warehouse)
  declare warehouse: HasOne<typeof Warehouse>
}
