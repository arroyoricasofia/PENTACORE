import { DateTime } from 'luxon'
import { BaseModel, column, belongsTo, scope, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Category from '#models/category'
import ProductVariation from '#models/product_variation'
import { Measurement } from '@pentacore/models'
import ProductImage from '#models/product_image'

export default class Product extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare categoryId: number

  @column()
  declare slug: string

  @column()
  declare name: string

  @column()
  declare associatedVariationId: number

  @column()
  declare description: string | null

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

  @belongsTo(() => ProductVariation, { foreignKey: 'associatedVariationId' })
  declare associatedVariation: BelongsTo<typeof ProductVariation>

  @hasMany(() => ProductImage)
  declare images: HasMany<typeof ProductImage>

  @hasMany(() => ProductVariation)
  declare variations: HasMany<typeof ProductVariation>
}
