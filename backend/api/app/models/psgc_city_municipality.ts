import { BaseModel, column, belongsTo } from '@adonisjs/lucid/orm'
import { DateTime } from 'luxon'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import PsgcProvince from '#models/psgc_province'

export default class PsgcCityMunicipality extends BaseModel {
  static selfAssignPrimaryKey = true

  static get table() {
    return 'psgc_cities_municipalities'
  }

  @column({ isPrimary: true })
  declare code: string

  @column()
  declare name: string

  @column()
  declare type: string

  @column({ serializeAs: 'provinceCode' })
  declare provinceCode: string | null

  @column()
  declare province: string | null

  @column.dateTime({ serializeAs: 'syncedAt' })
  declare syncedAt: DateTime

  @belongsTo(() => PsgcProvince, { foreignKey: 'provinceCode' })
  declare provinceRel: BelongsTo<typeof PsgcProvince>
}
