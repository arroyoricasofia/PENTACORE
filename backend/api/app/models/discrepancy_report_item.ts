import { DiscrepancyReportItemSchema } from '#database/schema'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import { belongsTo } from '@adonisjs/lucid/orm'
import Variation from '#models/variation'
import DiscrepancyReport from '#models/discrepancy_report'

export default class DiscrepancyReportItem extends DiscrepancyReportItemSchema {
  @belongsTo(() => Variation)
  declare variation: BelongsTo<typeof Variation>

  @belongsTo(() => DiscrepancyReport)
  declare discrepancyReport: BelongsTo<typeof DiscrepancyReport>
}
