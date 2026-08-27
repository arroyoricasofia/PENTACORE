import { DateTime } from 'luxon'
import { BaseModel, column, belongsTo, afterSave, afterDelete } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Variation from '#models/variation'
import User from '#models/user'
import { CustomerProductDiscountStatus } from '@pentacore/models'
import { PortalBadgesService } from '#services/portal_badges_service'

export default class CustomerProductDiscount extends BaseModel {
  public static table = 'customer_product_discounts'

  @afterSave()
  @afterDelete()
  static async onDiscountChange() {
    void PortalBadgesService.invalidate()
  }

  @column({ isPrimary: true, serializeAs: 'userId' })
  declare userId: string

  @column({ isPrimary: true, serializeAs: 'variationId' })
  declare variationId: number

  @column({
    consume: (value) => Number.parseFloat(value),
  })
  declare price: number

  @column({
    consume: (value) => (value !== null && value !== undefined ? Number.parseFloat(value) : null),
    serializeAs: 'adjustedPrice',
  })
  declare adjustedPrice: number | null

  @column()
  declare status: CustomerProductDiscountStatus

  @column.dateTime({ autoCreate: true, serializeAs: 'createdAt' })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: 'updatedAt' })
  declare updatedAt: DateTime

  @belongsTo(() => User, { foreignKey: 'userId' })
  declare user: BelongsTo<typeof User>

  @belongsTo(() => Variation, { foreignKey: 'variationId' })
  declare variation: BelongsTo<typeof Variation>
}
