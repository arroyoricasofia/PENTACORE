import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Variation from '#models/variation'
import Supplier from '#models/supplier'
import User from '#models/user'

export default class SupplierStock extends BaseModel {
  @column({ isPrimary: true })
  declare id: string

  @column()
  declare variationId: number

  @column()
  declare supplierId: string

  @column()
  declare status: string

  @column({
    consume: (value) => (value === null || value === undefined ? null : Number.parseFloat(value)),
  })
  declare price: number | null

  @column()
  declare quantityPromised: number | null

  @column()
  declare updatedByUserId: string | null

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime

  @belongsTo(() => Variation)
  declare variation: BelongsTo<typeof Variation>

  @belongsTo(() => Supplier)
  declare supplier: BelongsTo<typeof Supplier>

  @belongsTo(() => User, { foreignKey: 'updatedByUserId' })
  declare updatedBy: BelongsTo<typeof User>
}
