import { DateTime } from 'luxon'
import { BaseModel, column, belongsTo, hasOne, beforeCreate } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasOne } from '@adonisjs/lucid/types/relations'
import Country from '#models/country'
import User from '#models/user'
import Supplier from '#models/supplier'
import Warehouse from '#models/warehouse'
import { randomUUID } from 'node:crypto'
import encryption from '@adonisjs/core/services/encryption'

export default class Address extends BaseModel {
  static selfAssignPrimaryKey = true
  @column({ isPrimary: true })
  declare id: string

  @column()
  declare countryId: number

  @column()
  declare userId: string

  @column({
    prepare: (value) => (value !== null && value !== undefined ? encryption.encrypt(value) : null),
    consume: (value) => {
      if (!value) return null
      try {
        const decrypted = encryption.decrypt<string>(value)
        return decrypted === null ? value : decrypted
      } catch {
        return value
      }
    },
  })
  declare addressLine: string

  @column({
    prepare: (value) => (value !== null && value !== undefined ? encryption.encrypt(value) : null),
    consume: (value) => {
      if (!value) return null
      try {
        const decrypted = encryption.decrypt<string>(value)
        return decrypted === null ? value : decrypted
      } catch {
        return value
      }
    },
  })
  declare cityMunicipality: string

  @column()
  declare cityMunicipalityCode: string | null

  @column({
    prepare: (value) => (value !== null && value !== undefined ? encryption.encrypt(value) : null),
    consume: (value) => {
      if (!value) return null
      try {
        const decrypted = encryption.decrypt<string>(value)
        return decrypted === null ? value : decrypted
      } catch {
        return value
      }
    },
  })
  declare province: string | null

  @column()
  declare provinceCode: string | null

  @column({
    prepare: (value) => (value !== null && value !== undefined ? encryption.encrypt(value) : null),
    consume: (value) => {
      if (!value) return null
      try {
        const decrypted = encryption.decrypt<string>(value)
        return decrypted === null ? value : decrypted
      } catch {
        return value
      }
    },
  })
  declare barangay: string

  @column()
  declare barangayCode: string | null

  @column({
    prepare: (value) => (value !== null && value !== undefined ? encryption.encrypt(value) : null),
    consume: (value) => {
      if (!value) return null
      try {
        const decrypted = encryption.decrypt<string>(value)
        return decrypted === null ? value : decrypted
      } catch {
        return value
      }
    },
  })
  declare street: string | null

  @column({
    prepare: (value) => (value !== null && value !== undefined ? encryption.encrypt(value) : null),
    consume: (value) => {
      if (!value) return null
      try {
        const decrypted = encryption.decrypt<string>(value)
        return decrypted === null ? value : decrypted
      } catch {
        return value
      }
    },
  })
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
