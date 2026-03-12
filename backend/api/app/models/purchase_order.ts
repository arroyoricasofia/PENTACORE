import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Supplier from '#models/supplier'
import Budgeting from '#models/budgeting'
import InventoryOrder from '#models/inventory_order'

export default class PurchaseOrder extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare inventoryOrderId: string

  @column()
  declare supplierId: string

  @column()
  declare budgetingId: number | null

  @column.dateTime({ autoCreate: true, serializeAs: null })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: null })
  declare updatedAt: DateTime

  @belongsTo(() => InventoryOrder, { foreignKey: 'warehouseOrderNumber' })
  declare inventoryOrder: BelongsTo<typeof InventoryOrder>

  @belongsTo(() => Supplier, { foreignKey: 'supplierId' })
  declare supplier: BelongsTo<typeof Supplier>

  @belongsTo(() => Budgeting, { foreignKey: 'budgetingId' })
  declare budgeting: BelongsTo<typeof Budgeting>
}
