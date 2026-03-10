// models/physical_count_variance.ts
import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import { DateTime } from 'luxon'
import PhysicalCountReport from '#models/physical_count_report'
import Variation from '#models/variation'

export default class PhysicalCountVariance extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare reportId: string

  @column()
  declare variationId: number

  // Opening snapshot
  @column()
  declare openingSnapshotGood: number

  @column()
  declare openingSnapshotSemiDamaged: number

  @column()
  declare openingSnapshotDamaged: number

  // Opening counted
  @column()
  declare openingCountedGood: number

  @column()
  declare openingCountedSemiDamaged: number

  @column()
  declare openingCountedDamaged: number

  // Opening variance
  @column()
  declare openingVarianceGood: number

  @column()
  declare openingVarianceSemiDamaged: number

  @column()
  declare openingVarianceDamaged: number

  // Closing snapshot
  @column()
  declare closingSnapshotGood: number

  @column()
  declare closingSnapshotSemiDamaged: number

  @column()
  declare closingSnapshotDamaged: number

  // Closing counted
  @column()
  declare closingCountedGood: number

  @column()
  declare closingCountedSemiDamaged: number

  @column()
  declare closingCountedDamaged: number

  // Closing variance
  @column()
  declare closingVarianceGood: number

  @column()
  declare closingVarianceSemiDamaged: number

  @column()
  declare closingVarianceDamaged: number

  // Flags
  @column()
  declare hasOpeningVariance: boolean

  @column()
  declare hasClosingVariance: boolean

  @column()
  declare hasVariance: boolean

  @column()
  declare isClosingComplete: boolean

  @column.dateTime({ autoCreate: true, serializeAs: null })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: null })
  declare updatedAt: DateTime

  @belongsTo(() => PhysicalCountReport)
  declare report: BelongsTo<typeof PhysicalCountReport>

  @belongsTo(() => Variation)
  declare variation: BelongsTo<typeof Variation>
}
