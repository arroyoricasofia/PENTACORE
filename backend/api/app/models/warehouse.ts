import { DateTime } from 'luxon'
import { BaseModel, column, belongsTo, scope, manyToMany, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany, ManyToMany } from '@adonisjs/lucid/types/relations'
import Address from '#models/address'
import User from '#models/user'
import Adjustment from '#models/adjustment'
import Inventory from '#models/inventory'
import TransferOrder from '#models/transfer_order'

export default class Warehouse extends BaseModel {
  @column({ isPrimary: true })
  declare id: string

  @column()
  declare name: string

  @column()
  declare addressId: number

  @column()
  declare isActive: boolean

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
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

  public async restore() {
    this.deletedAt = null
    await this.save()
  }

  @belongsTo(() => Address)
  declare address: BelongsTo<typeof Address>

  @manyToMany(() => User, {
    pivotTable: 'warehouse_scopes',
    localKey: 'id',
    pivotForeignKey: 'warehouse_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'user_id',
    pivotTimestamps: {
      createdAt: true,
      updatedAt: false,
    },
  })
  declare users: ManyToMany<typeof User>

  @hasMany(() => Adjustment)
  declare adjustments: HasMany<typeof Adjustment>

  @hasMany(() => Inventory)
  declare inventories: HasMany<typeof Inventory>

  @hasMany(() => TransferOrder, {
    foreignKey: 'fromWarehouseId',
  })
  declare sentTransfers: HasMany<typeof TransferOrder>

  @hasMany(() => TransferOrder, {
    foreignKey: 'toWarehouseId',
  })
  declare receivedTransfers: HasMany<typeof TransferOrder>
}
