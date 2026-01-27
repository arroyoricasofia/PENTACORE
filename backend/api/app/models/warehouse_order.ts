import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column, hasMany, scope } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import { WarehouseOrderStatus, WarehouseOrderType } from '@pentacore/models'
import Warehouse from '#models/warehouse'
import User from '#models/user'
import PurchaseOrder from '#models/purchase_order'
import TransferOrder from '#models/transfer_order'

export default class WarehouseOrder extends BaseModel {
  @column({ isPrimary: true })
  declare id: string

  @column()
  declare orderId: string

  @column.date()
  declare expectedDeliveryDate: DateTime

  @column.dateTime()
  declare deliveredAt: DateTime | null

  @column()
  declare type: WarehouseOrderType

  @column()
  declare status: WarehouseOrderStatus

  @column()
  declare warehouseId: string

  @column()
  declare note: string | null

  @column()
  declare verifiedBy: string | null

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

  @belongsTo(() => Warehouse)
  declare warehouse: BelongsTo<typeof Warehouse>

  @belongsTo(() => User, { foreignKey: 'verifiedBy' })
  declare verifier: BelongsTo<typeof User>

  @hasMany(() => PurchaseOrder)
  declare purchases: HasMany<typeof PurchaseOrder>

  @hasMany(() => TransferOrder)
  declare transfers: HasMany<typeof TransferOrder>
}
