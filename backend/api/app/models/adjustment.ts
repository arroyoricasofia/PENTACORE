import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column, manyToMany, scope } from '@adonisjs/lucid/orm'
import type { BelongsTo, ManyToMany } from '@adonisjs/lucid/types/relations'
import { AdjustmentStatus } from '@pentacore/models'
import User from '#models/user'
import Warehouse from '#models/warehouse'
import ProductVariation from '#models/product_variation'

export default class Adjustment extends BaseModel {
  @column({ isPrimary: true })
  declare id: string

  @column()
  declare reason: string

  @column()
  declare warehouseId: string

  @column()
  declare createdBy: string

  @column()
  declare completedBy: string

  @column()
  declare warehouseSupervisor: string

  @column()
  declare status: AdjustmentStatus

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime

  @column.dateTime({ serializeAs: null })
  public deletedAt?: DateTime | null

  static ignoreDeleted = scope((query) => {
    query.whereNull('deletedAt')
  })

  public async softDelete() {
    this.deletedAt = DateTime.now()
    await this.save()
  }

  public async restore() {
    this.deletedAt = null
    await this.save()
  }

  @belongsTo(() => Warehouse, { foreignKey: 'warehouseId' })
  declare warehouse: BelongsTo<typeof Warehouse>

  @belongsTo(() => User, { foreignKey: 'createdBy' })
  declare creator: BelongsTo<typeof User>

  @belongsTo(() => User, { foreignKey: 'completedBy' })
  declare completer: BelongsTo<typeof User>

  @belongsTo(() => User, { foreignKey: 'warehouseSupervisor' })
  declare supervisor: BelongsTo<typeof User>

  @manyToMany(() => ProductVariation, {
    pivotTable: 'adjustment_items',
    localKey: 'id',
    pivotForeignKey: 'adjustment_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'product_variation_id',
    pivotColumns: ['supply', 'quantity'],
    pivotTimestamps: true,
  })
  declare items: ManyToMany<typeof ProductVariation>
}
