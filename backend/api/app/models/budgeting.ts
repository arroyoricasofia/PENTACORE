import { DateTime } from 'luxon'
import { BaseModel, column, hasOne } from '@adonisjs/lucid/orm'
import { BudgetingCategory, BudgetingType, BudgetingValueType } from '@pentacore/models'
import PurchaseOrder from '#models/purchase_order'
import type { HasOne } from '@adonisjs/lucid/types/relations'

export default class Budgeting extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare name: string

  @column()
  declare amount: number | null

  @column()
  declare category: BudgetingCategory

  @column()
  declare value: BudgetingValueType

  @column()
  declare type: BudgetingType

  @column({
    consume: (value) => Number.parseFloat(value),
  })
  declare minValue: number | null

  @column({
    consume: (value) => Number.parseFloat(value),
  })
  declare maxValue: number | null

  @column({
    consume: (value) => Number.parseFloat(value),
  })
  declare description: string

  @column.dateTime({ autoCreate: true, serializeAs: null })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: null })
  declare updatedAt: DateTime

  @hasOne(() => PurchaseOrder)
  declare purchaseOrder: HasOne<typeof PurchaseOrder>
}
