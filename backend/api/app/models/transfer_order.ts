import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import WarehouseOrder from '#models/warehouse_order'
import Warehouse from '#models/warehouse'

export default class TransferOrder extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare warehouseOrderNumber: string

  @column()
  declare fromWarehouseId: string

  @column()
  declare toWarehouseId: string

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime

  @belongsTo(() => WarehouseOrder, { foreignKey: 'warehouseOrderNumber' })
  declare warehouseOrder: BelongsTo<typeof WarehouseOrder>

  @belongsTo(() => Warehouse, { foreignKey: 'fromWarehouseId' })
  declare fromWarehouse: BelongsTo<typeof Warehouse>

  @belongsTo(() => Warehouse, { foreignKey: 'toWarehouseId' })
  declare toWarehouse: BelongsTo<typeof Warehouse>
}
