import { DateTime } from 'luxon'
import { BaseModel, column, belongsTo, scope, manyToMany, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany, ManyToMany } from '@adonisjs/lucid/types/relations'
import { Measurement } from '@pentacore/models'
import Attribute from '#models/attribute'
import Product from '#models/product'

export default class Category extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare name: string

  @column()
  declare slug: string

  @column()
  declare measurement: Measurement

  @column()
  declare parentId: number | null

  @column()
  declare path: string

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

  @belongsTo(() => Category, {
    foreignKey: 'parentId',
  })
  declare parent: BelongsTo<typeof Category>

  @manyToMany(() => Attribute, {
    pivotTable: 'category_attributes',
    localKey: 'id',
    pivotForeignKey: 'category_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'attribute_id',
    pivotColumns: ['assignment'],
    pivotTimestamps: {
      createdAt: true,
      updatedAt: false,
    },
  })
  declare attributes: ManyToMany<typeof Attribute>

  @hasMany(() => Category)
  declare children: HasMany<typeof Category>

  @hasMany(() => Product)
  declare products: HasMany<typeof Product>
}
