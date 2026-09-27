import { DateTime } from 'luxon'
import {
  BaseModel,
  beforeCreate,
  beforeSave,
  belongsTo,
  column,
  hasMany,
  scope,
} from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Address from '#models/address'
import PurchaseOrder from '#models/purchase_order'
import { randomUUID } from 'node:crypto'
import encryption from '@adonisjs/core/services/encryption'
import { PurchaseOrderType } from '@pentacore/models'
import PurchaseRequisition from '#models/purchase_requisition'
import { isValidPhoneNumber } from '@pentacore/validators'

export default class Supplier extends BaseModel {
  static selfAssignPrimaryKey = true

  @beforeSave()
  static validatePhone(supplier: Supplier) {
    if (supplier.phoneNumber && !isValidPhoneNumber(supplier.phoneNumber)) {
      throw new Error('Invalid phone number format for supplier')
    }
  }

  @column({ isPrimary: true })
  declare id: string

  @column()
  declare name: string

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
  declare email: string | null

  @column({
    columnName: 'phone_number',
    serializeAs: 'phoneNumber',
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
  declare phoneNumber: string | null

  @column()
  declare addressId: string | null

  @column.dateTime({ autoCreate: true, serializeAs: null })
  declare createdAt: DateTime

  @column({ columnName: 'purchase_type' })
  declare purchaseType: PurchaseOrderType

  @column()
  declare credit: number

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: null })
  declare updatedAt: DateTime

  @column.dateTime({ serializeAs: null })
  public deletedAt?: DateTime | null

  static ignoreDeleted = scope((query) => {
    query.whereNull('deletedAt')
  })

  public async softDelete() {
    this.deletedAt = DateTime.now()
    await this.save()
  }

  @belongsTo(() => Address, { foreignKey: 'addressId' })
  declare address: BelongsTo<typeof Address>

  @hasMany(() => PurchaseOrder)
  declare purchaseOrders: HasMany<typeof PurchaseOrder>

  @hasMany(() => PurchaseRequisition)
  declare purchaseRequisitions: HasMany<typeof PurchaseRequisition>

  @beforeCreate()
  static assignUuid(supplier: Supplier) {
    supplier.id = randomUUID()
  }
}
