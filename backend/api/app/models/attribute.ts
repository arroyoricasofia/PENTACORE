import { DateTime } from 'luxon'
import { BaseModel, beforeFind, belongsTo, column, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import AttributeValue from '#models/attribute_value'
import Category from '#models/category'
import { Measurement } from '@pentacore/models'
import type { ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'

export default class Attribute extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare name: string

  @column()
  declare categoryId: number

  @column()
  declare measurement: Measurement | null

  @column.dateTime({ autoCreate: true, serializeAs: null })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: null })
  declare updatedAt: DateTime

  @column.dateTime({ serializeAs: null })
  public deletedAt?: DateTime | null

  @beforeFind()
  static ignoreDeleted(query: ModelQueryBuilderContract<typeof Attribute>) {
    query.whereNull('deleted_at')
  }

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

  @hasMany(() => AttributeValue)
  declare values: HasMany<typeof AttributeValue>
}
