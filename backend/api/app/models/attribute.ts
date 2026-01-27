import { DateTime } from 'luxon'
import { BaseModel, column, hasMany, manyToMany } from '@adonisjs/lucid/orm'
import type { HasMany, ManyToMany } from '@adonisjs/lucid/types/relations'
import Category from '#models/category'
import AttributeValue from '#models/attribute_value'

export default class Attribute extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare name: string

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime

  @manyToMany(() => Category, {
    pivotTable: 'category_attributes',
    localKey: 'id',
    pivotForeignKey: 'attribute_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'category_id',
    pivotColumns: ['assignment'],
    pivotTimestamps: {
      createdAt: true,
      updatedAt: false,
    },
  })
  declare categories: ManyToMany<typeof Category>

  @hasMany(() => AttributeValue)
  declare values: HasMany<typeof AttributeValue>
}
