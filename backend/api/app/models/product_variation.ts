import { DateTime } from 'luxon'
import { BaseModel, column, belongsTo, scope, manyToMany, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany, ManyToMany } from '@adonisjs/lucid/types/relations'
import Product from '#models/product'
import Adjustment from '#models/adjustment'
import AttributeValue from '#models/attribute_value'
import Inventory from '#models/inventory'

export default class ProductVariation extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare productId: number

  @column()
  declare sku: string

  @column()
  declare isAvailable: boolean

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

  @belongsTo(() => Product)
  declare product: BelongsTo<typeof Product>

  @manyToMany(() => Adjustment, {
    pivotTable: 'adjustment_items',
    localKey: 'id',
    pivotForeignKey: 'product_variation_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'adjustment_id',
    pivotColumns: ['supply'],
    pivotTimestamps: true,
  })
  declare adjustments: ManyToMany<typeof Adjustment>

  @manyToMany(() => AttributeValue, {
    pivotTable: 'variation_attributes',
    localKey: 'id',
    pivotForeignKey: 'variation_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'attribute_value_id',
    pivotTimestamps: {
      createdAt: true,
      updatedAt: false,
    },
  })
  declare variations: ManyToMany<typeof AttributeValue>

  @hasMany(() => Inventory)
  declare inventories: HasMany<typeof Inventory>

  @hasMany(() => Product)
  declare associatedProduct: HasMany<typeof Product>
}
