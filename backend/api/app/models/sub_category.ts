import { DateTime } from 'luxon'
import { BaseModel, column, hasMany, hasManyThrough } from '@adonisjs/lucid/orm'
import { Measurement } from '@pentacore/models'
import Product from '#models/product'
import type { HasMany, HasManyThrough } from '@adonisjs/lucid/types/relations'
import Attribute from '#models/attribute'
import Category from '#models/category'

export default class SubCategory extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare name: string

  @column()
  declare slug: string

  @column()
  declare measurement: Measurement

  @column()
  declare categoryId: number

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime

  @hasMany(() => Product)
  declare products: HasMany<typeof Product>

  @hasManyThrough([() => Attribute, () => Category])
  declare attributes: HasManyThrough<typeof Attribute>
}
