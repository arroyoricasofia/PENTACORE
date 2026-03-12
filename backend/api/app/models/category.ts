import { DateTime } from 'luxon'
import {
  BaseModel,
  column,
  belongsTo,
  scope,
  hasMany,
  hasManyThrough,
  beforeCreate,
} from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany, HasManyThrough } from '@adonisjs/lucid/types/relations'
import { ProductUnit } from '@pentacore/models'
import Attribute from '#models/attribute'
import Product from '#models/product'
import AttributeValue from '#models/attribute_value'
import ReturnPolicy from '#models/return_policy'
import SubCategory from '#models/sub_category'
import { createSlug } from '@pentacore/utils'

export default class Category extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare name: string

  @column()
  declare slug: string

  @column()
  declare measurement: ProductUnit

  @column()
  declare path: string

  @column()
  declare returnPolicyId: number | null

  @column.dateTime({ autoCreate: true, serializeAs: null })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: null })
  declare updatedAt: DateTime

  @column.dateTime({ serializeAs: null })
  public deletedAt?: DateTime | null

  static ignoreDeleted = scope((query) => {
    query.whereNull('deletedAt')
  })

  static onlyDeleted = scope((query) => {
    query.whereNotNull('deletedAt')
  })

  @beforeCreate()
  static assignSlug(category: Category) {
    category.slug = createSlug(category.name)
  }

  public async softDelete() {
    this.deletedAt = DateTime.now()
    await this.save()
  }

  public async restore() {
    this.deletedAt = null
    await this.save()
  }

  @belongsTo(() => ReturnPolicy)
  declare returnPolicy: BelongsTo<typeof ReturnPolicy>

  @hasMany(() => Attribute)
  declare attributes: HasMany<typeof Attribute>

  @hasMany(() => SubCategory)
  declare subCategories: HasMany<typeof SubCategory>

  @hasMany(() => Product)
  declare products: HasMany<typeof Product>

  @hasManyThrough([() => AttributeValue, () => Attribute])
  declare posts: HasManyThrough<typeof AttributeValue>
}
