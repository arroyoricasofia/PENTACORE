import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Warehouse from '#models/warehouse'
import InventoryOrder from '#models/inventory_order'

export default class TransferOrder extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare inventoryOrderId: string

  @column()
  declare fromWarehouseId: string

  @column.dateTime({ autoCreate: true, serializeAs: null })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: null })
  declare updatedAt: DateTime

  @belongsTo(() => InventoryOrder, { foreignKey: 'inventoryOrderId' })
  declare inventoryOrder: BelongsTo<typeof InventoryOrder>

  @belongsTo(() => Warehouse, { foreignKey: 'fromWarehouseId' })
  declare fromWarehouse: BelongsTo<typeof Warehouse>
}
