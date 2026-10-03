import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Supplier from '#models/supplier'
import Variation from '#models/variation'

export default class UndeliveredPurchaseOrderItem extends BaseModel {
  static table = 'undelivered_purchase_order_items'

  @column({ isPrimary: true })
  declare id: number

  @column()
  declare supplierId: string

  @column()
  declare variationId: number

  /**
   * Running tally of undelivered units for this supplier + variation pair.
   * Positive  = supplier still owes units.
   * Negative  = supplier over-delivered (net excess).
   */
  @column()
  declare quantity: number

  @column.dateTime({ autoCreate: true, serializeAs: null })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: null })
  declare updatedAt: DateTime

  @belongsTo(() => Supplier, { foreignKey: 'supplierId' })
  declare supplier: BelongsTo<typeof Supplier>

  @belongsTo(() => Variation, { foreignKey: 'variationId' })
  declare variation: BelongsTo<typeof Variation>
}
