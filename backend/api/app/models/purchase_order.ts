import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Budgeting from '#models/budgeting'
import InventoryOrder from '#models/inventory_order'
import PurchaseRequisition from '#models/purchase_requisition'
import { PurchaseOrderType } from '@pentacore/models'
import Supplier from '#models/supplier'

export default class PurchaseOrder extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare inventoryOrderId: string

  @column()
  declare purchaseRequisitionId: string | null

  @column()
  declare budgetingId: number | null

  @column.dateTime({ autoCreate: true, serializeAs: null })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: null })
  declare updatedAt: DateTime

  @column()
  declare type: PurchaseOrderType

  @column()
  declare supplierId: string | null

  @column()
  declare pallets: number | null

  @column()
  declare paid: boolean

  @column({ columnName: 'paid_amount', serializeAs: 'paidAmount' })
  declare paidAmount: number | null

  @column({ columnName: 'credit_amount', serializeAs: 'creditAmount' })
  declare creditAmount: number | null

  @belongsTo(() => InventoryOrder, { foreignKey: 'inventoryOrderId' })
  declare inventoryOrder: BelongsTo<typeof InventoryOrder>

  @belongsTo(() => Budgeting, { foreignKey: 'budgetingId' })
  declare budgeting: BelongsTo<typeof Budgeting>

  @belongsTo(() => PurchaseRequisition)
  declare purchaseRequisition: BelongsTo<typeof PurchaseRequisition>

  @belongsTo(() => Supplier)
  declare supplier: BelongsTo<typeof Supplier>
}
