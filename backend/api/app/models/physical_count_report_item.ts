import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import PhysicalCountReport from '#models/physical_count_report'
import { InventoryReportTime } from '@pentacore/models'
import Variation from '#models/variation'

export default class PhysicalCountReportItem extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare reportId: string

  @column()
  declare time: InventoryReportTime

  @column()
  declare variationId: number

  @column()
  declare good: number

  @column()
  declare semiDamaged: number

  @column()
  declare damaged: number

  @column.dateTime({ autoCreate: true, serializeAs: null })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: null })
  declare updatedAt: DateTime

  @belongsTo(() => PhysicalCountReport, {
    foreignKey: 'reportId',
  })
  declare report: BelongsTo<typeof PhysicalCountReport>

  @belongsTo(() => Variation, {
    foreignKey: 'variationId',
  })
  declare variation: BelongsTo<typeof Variation>

  // get variation() {
  //   return this.inventory?.variation
  // }
}
