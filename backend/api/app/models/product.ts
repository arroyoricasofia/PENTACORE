import { DateTime } from 'luxon'
import { BaseModel, column, belongsTo, scope, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Category from '#models/category'
import { Measurement } from '@pentacore/models'
import ProductImage from '#models/product_image'
import Variation from '#models/variation'
import SubCategory from '#models/sub_category'

export default class Product extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare categoryId: number

  @column()
  declare subCategoryId: number

  @column()
  declare slug: string

  @column()
  declare name: string

  @column()
  declare associatedVariationId: number | null

  @column()
  declare defaultVariationId: number

  @column()
  declare description: string | null

  @column()
  declare thumbnailImageId: number | null

  @column()
  declare measurement: Measurement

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

  @belongsTo(() => Category)
  declare category: BelongsTo<typeof Category>

  @belongsTo(() => SubCategory)
  declare subCategory: BelongsTo<typeof SubCategory>

  @belongsTo(() => Variation, { foreignKey: 'defaultVariationId' })
  declare defaultVariation: BelongsTo<typeof Variation>

  @belongsTo(() => Variation, { foreignKey: 'associatedVariationId' })
  declare associatedVariation: BelongsTo<typeof Variation>

  @belongsTo(() => ProductImage, { foreignKey: 'thumbnailImageId' })
  declare thumbnail: BelongsTo<typeof ProductImage>

  @hasMany(() => ProductImage)
  declare images: HasMany<typeof ProductImage>

  @hasMany(() => Variation)
  declare variations: HasMany<typeof Variation>
}
