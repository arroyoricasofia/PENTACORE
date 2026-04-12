import { DateTime } from 'luxon'
import { BaseModel, beforeCreate, column, hasMany, hasManyThrough } from '@adonisjs/lucid/orm'
import Product from '#models/product'
import type { HasMany, HasManyThrough } from '@adonisjs/lucid/types/relations'
import Attribute from '#models/attribute'
import Category from '#models/category'
import { createSlug } from '@pentacore/utils'

export default class SubCategory extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare name: string

  @column()
  declare slug: string

  @column()
  declare categoryId: number

  @column.dateTime({ autoCreate: true, serializeAs: null })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: null })
  declare updatedAt: DateTime

  @hasMany(() => Product)
  declare products: HasMany<typeof Product>

  @hasManyThrough([() => Attribute, () => Category])
  declare attributes: HasManyThrough<typeof Attribute>

  @beforeCreate()
  static assignSlug(subCategory: SubCategory) {
    if (subCategory.slug) {
      return
    }

    subCategory.slug = createSlug(subCategory.name)
  }
}
