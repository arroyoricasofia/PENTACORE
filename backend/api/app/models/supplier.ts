import { DateTime } from 'luxon'
import { BaseModel, beforeCreate, belongsTo, column, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Address from '#models/address'
import PurchaseOrder from '#models/purchase_order'
import { randomUUID } from 'node:crypto'

export default class Supplier extends BaseModel {
  static selfAssignPrimaryKey = true

  @column({ isPrimary: true })
  declare id: string

  @column()
  declare name: string

  @column()
  declare email: string | null

  @column()
  declare phoneNumber: string | null

  @column()
  declare addressId: number | null

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime

  @belongsTo(() => Address, { foreignKey: 'addressId' })
  declare address: BelongsTo<typeof Address>

  @hasMany(() => PurchaseOrder)
  declare purchaseOrders: HasMany<typeof PurchaseOrder>

  @beforeCreate()
  static assignUuid(supplier: Supplier) {
    supplier.id = randomUUID()
  }
}
