import { DateTime } from 'luxon'
import {
  BaseModel,
  column,
  belongsTo,
  scope,
  hasMany,
  beforeCreate,
  computed,
} from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Category from '#models/category'
import File from '#models/file'
import Variation from '#models/variation'
import SubCategory from '#models/sub_category'
import ReturnPolicy from '#models/return_policy'
import { createSlug } from '@pentacore/utils'
import { ProductType } from '@pentacore/models'

export default class Product extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare categoryId: number

  @column()
  declare subCategoryId: number | null

  @column()
  declare slug: string

  @column()
  declare type: ProductType

  @column()
  declare name: string

  @column()
  declare associatedVariationId: number | null

  @column()
  declare defaultVariationId: number

  @column()
  declare description: string | null

  @column()
  declare increment: number | null

  @column()
  declare thumbnailFileId: string | null

  @column()
  declare returnPolicyId: number | null

  @column.dateTime({ autoCreate: true, serializeAs: null })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: null })
  declare updatedAt: DateTime

  @column.dateTime({ serializeAs: null })
  public deletedAt?: DateTime | null

  @computed()
  get variationsCount(): number {
    return Number(this.$extras.variationsCount ?? 0)
  }

  @computed()
  get activeVariations(): number {
    return Number(this.$extras.activeVariations ?? 0)
  }

  @computed()
  get unpricedVariationsCount(): number {
    return Number(this.$extras.unpricedVariationsCount ?? 0)
  }

  @computed()
  get hasUnpricedVariations(): boolean {
    return Number(this.$extras.unpricedVariationsCount ?? 0) > 0
  }

  @computed()
  get isActive(): boolean {
    return Number(this.$extras.activeVariations) > 0
  }

  @computed()
  get measurement(): string | null {
    return this.category?.measurement ?? null
  }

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

  @beforeCreate()
  static assignSlug(product: Product) {
    product.slug = createSlug(product.name)
  }

  @belongsTo(() => Category, { foreignKey: 'categoryId' })
  declare category: BelongsTo<typeof Category>

  @belongsTo(() => SubCategory)
  declare subCategory: BelongsTo<typeof SubCategory>

  @belongsTo(() => Variation, { foreignKey: 'defaultVariationId' })
  declare defaultVariation: BelongsTo<typeof Variation>

  @belongsTo(() => Variation, { foreignKey: 'associatedVariationId' })
  declare associatedVariation: BelongsTo<typeof Variation>

  @belongsTo(() => File, { foreignKey: 'thumbnailFileId' })
  declare thumbnail: BelongsTo<typeof File>

  @belongsTo(() => ReturnPolicy)
  declare returnPolicy: BelongsTo<typeof ReturnPolicy>

  @hasMany(() => Variation)
  declare variations: HasMany<typeof Variation>

  @hasMany(() => File, {
    foreignKey: 'resourceId',
    onQuery: (query) => query.where('resourceType', 'product').orderBy('sortOrder', 'asc'),
  })
  declare imagesRelation: HasMany<typeof File>

  @computed()
  get images(): any[] {
    if (!this.imagesRelation) return []
    return this.imagesRelation.map((file) => ({
      id: file.id,
      url: file.url,
      order: file.sortOrder ?? 0,
      productId: this.id,
    }))
  }
}
