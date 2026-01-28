import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column, manyToMany, scope } from '@adonisjs/lucid/orm'
import type { BelongsTo, ManyToMany } from '@adonisjs/lucid/types/relations'
import ProductImage from '#models/product_image'
import ProductVariation from '#models/product_variation'
import Attribute from '#models/attribute'

export default class AttributeValue extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare attributeId: number

  @column()
  declare value: string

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

  @belongsTo(() => Attribute, { foreignKey: 'attributeId' })
  declare attribute: BelongsTo<typeof Attribute>

  @manyToMany(() => ProductImage, {
    pivotTable: 'product_image_attributes',
    localKey: 'id',
    pivotForeignKey: 'attribute_value_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'product_image_id',
    pivotTimestamps: {
      createdAt: true,
      updatedAt: false,
    },
  })
  declare images: ManyToMany<typeof ProductImage>

  @manyToMany(() => ProductVariation, {
    pivotTable: 'variation_attributes',
    localKey: 'id',
    pivotForeignKey: 'attribute_value_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'variation_id',
    pivotTimestamps: {
      createdAt: true,
      updatedAt: false,
    },
  })
  declare variations: ManyToMany<typeof ProductVariation>
}
