import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import WarehouseOrder from '#models/warehouse_order'
import Supplier from '#models/supplier'
import Budgeting from '#models/budgeting'

export default class PurchaseOrder extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare warehouseOrderNumber: string

  @column()
  declare supplierId: string

  @column()
  declare budgetingId: number

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime

  @belongsTo(() => WarehouseOrder, { foreignKey: 'warehouseOrderNumber' })
  declare warehouseOrder: BelongsTo<typeof WarehouseOrder>

  @belongsTo(() => Supplier, { foreignKey: 'supplierId' })
  declare supplier: BelongsTo<typeof Supplier>

  @belongsTo(() => Budgeting, { foreignKey: 'budgetingId' })
  declare budgeting: BelongsTo<typeof Budgeting>
}
