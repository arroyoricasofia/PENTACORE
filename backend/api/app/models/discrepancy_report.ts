import { DiscrepancyReportSchema } from '#database/schema'
import { beforeCreate, hasMany, manyToMany } from '@adonisjs/lucid/orm'
import Variation from '#models/variation'
import type { HasMany, ManyToMany } from '@adonisjs/lucid/types/relations'
import DiscrepancyReportItem from '#models/discrepancy_report_item'
import { randomUUID } from 'node:crypto'

export default class DiscrepancyReport extends DiscrepancyReportSchema {
  static selfAssignPrimaryKey = true

  @beforeCreate()
  static assignUuid(discrepancyReport: DiscrepancyReport) {
    discrepancyReport.id = randomUUID()
  }

  @manyToMany(() => Variation, {
    pivotTable: 'discrepancy_report_item',
    localKey: 'id',
    pivotForeignKey: 'discrepancy_report_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'variation_id',
    pivotColumns: ['damaged', 'semi_damaged'],
    pivotTimestamps: true,
  })
  declare variations: ManyToMany<typeof Variation>

  @hasMany(() => DiscrepancyReportItem)
  declare items: HasMany<typeof DiscrepancyReportItem>
}
