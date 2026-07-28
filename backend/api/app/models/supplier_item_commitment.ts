import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Warehouse from '#models/warehouse'
import Variation from '#models/variation'
import Supplier from '#models/supplier'
import User from '#models/user'

export default class SupplierItemCommitment extends BaseModel {
  @column({ isPrimary: true })
  declare id: string

  @column()
  declare warehouseId: string

  @column()
  declare variationId: number

  @column()
  declare supplierId: string

  @column()
  declare status: string

  @column()
  declare quantityPromised: number | null

  @column()
  declare updatedByUserId: string | null

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime

  @belongsTo(() => Warehouse)
  declare warehouse: BelongsTo<typeof Warehouse>

  @belongsTo(() => Variation)
  declare variation: BelongsTo<typeof Variation>

  @belongsTo(() => Supplier)
  declare supplier: BelongsTo<typeof Supplier>

  @belongsTo(() => User, { foreignKey: 'updatedByUserId' })
  declare updatedBy: BelongsTo<typeof User>
}
