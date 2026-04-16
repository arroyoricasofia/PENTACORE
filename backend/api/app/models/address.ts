import { DateTime } from 'luxon'
import { BaseModel, column, belongsTo, hasOne, beforeCreate } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasOne } from '@adonisjs/lucid/types/relations'
import Country from '#models/country'
import User from '#models/user'
import Supplier from '#models/supplier'
import Warehouse from '#models/warehouse'
import { randomUUID } from 'node:crypto'

export default class Address extends BaseModel {
  static selfAssignPrimaryKey = true
  @column({ isPrimary: true })
  declare id: string

  @column()
  declare countryId: number

  @column()
  declare userId: string

  @column()
  declare addressLine: string

  @column()
  declare cityMunicipality: string

  @column()
  declare cityMunicipalityCode: string | null

  @column()
  declare province: string | null

  @column()
  declare provinceCode: string | null

  @column()
  declare barangay: string

  @column()
  declare barangayCode: string | null

  @column()
  declare street: string

  @column()
  declare postalCode: string

  @column.dateTime({ autoCreate: true, serializeAs: null })
  declare createdAt: DateTime

  @beforeCreate()
  static assignUuid(address: Address) {
    address.id = randomUUID()
  }

  @belongsTo(() => Country)
  declare country: BelongsTo<typeof Country>

  // @manyToMany(() => User, {
  //   pivotTable: 'user_addresses',
  //   localKey: 'id',
  //   pivotForeignKey: 'address_id',
  //   relatedKey: 'id',
  //   pivotRelatedForeignKey: 'user_id',
  //   pivotColumns: ['address_type'],
  //   pivotTimestamps: {
  //     createdAt: true,
  //     updatedAt: false,
  //   },
  // })
  // declare users: ManyToMany<typeof User>

  @hasOne(() => User)
  declare user: HasOne<typeof User>

  @hasOne(() => Supplier)
  declare supplier: HasOne<typeof Supplier>

  @hasOne(() => Warehouse)
  declare warehouse: HasOne<typeof Warehouse>
}
