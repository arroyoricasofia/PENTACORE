import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column, manyToMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, ManyToMany } from '@adonisjs/lucid/types/relations'
import Product from '#models/product'
import AttributeValue from '#models/attribute_value'

export default class ProductImage extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare productId: number

  @column()
  declare imageUrl: string

  @column()
  declare order: number

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime

  @belongsTo(() => Product, { foreignKey: 'productId' })
  declare product: BelongsTo<typeof Product>

  @manyToMany(() => AttributeValue, {
    pivotTable: 'product_image_attributes',
    localKey: 'id',
    pivotForeignKey: 'product_image_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'attribute_value_id',
    pivotTimestamps: {
      createdAt: true,
      updatedAt: false,
    },
  })
  declare attributesValues: ManyToMany<typeof AttributeValue>
}
