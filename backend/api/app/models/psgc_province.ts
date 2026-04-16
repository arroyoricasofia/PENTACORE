import { BaseModel, column } from '@adonisjs/lucid/orm'
import { DateTime } from 'luxon'
import type { HasMany } from '@adonisjs/lucid/types/relations'
import { hasMany } from '@adonisjs/lucid/orm'
import PsgcCityMunicipality from '#models/psgc_city_municipality'

export default class PsgcProvince extends BaseModel {
  static selfAssignPrimaryKey = true

  static get table() {
    return 'psgc_provinces'
  }

  @column({ isPrimary: true })
  declare code: string

  @column()
  declare name: string

  @column()
  declare region: string

  @column.dateTime()
  declare syncedAt: DateTime

  @hasMany(() => PsgcCityMunicipality, { foreignKey: 'provinceCode' })
  declare cities: HasMany<typeof PsgcCityMunicipality>
}
