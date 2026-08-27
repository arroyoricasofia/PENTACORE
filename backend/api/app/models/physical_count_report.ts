import { DateTime } from 'luxon'
import {
  BaseModel,
  beforeCreate,
  afterSave,
  afterDelete,
  belongsTo,
  column,
  hasMany,
  manyToMany,
} from '@adonisjs/lucid/orm'
import { randomUUID } from 'node:crypto'
import User from '#models/user'
import type { BelongsTo, HasMany, ManyToMany } from '@adonisjs/lucid/types/relations'
import Variation from '#models/variation'
import PhysicalCountReportItem from '#models/physical_count_report_item'
import { PhysicalCountReportStatus } from '@pentacore/models'
import PhysicalCountVariance from '#models/physical_count_variance'
import { PortalBadgesService } from '#services/portal_badges_service'

export default class PhysicalCountReport extends BaseModel {
  @column({ isPrimary: true })
  declare id: string

  @column()
  declare warehouseId: string

  @column()
  declare createdBy: string

  @column()
  declare countedBy: string

  @column()
  declare note: string

  @column()
  declare status: PhysicalCountReportStatus

  @column.date()
  declare date: DateTime

  @column.dateTime()
  declare openingTime: DateTime

  @column.dateTime()
  declare closingTime: DateTime

  @column.dateTime({ autoCreate: true, serializeAs: null })
  declare createdAt: DateTime

  @beforeCreate()
  static assignUuid(physicalCountReport: PhysicalCountReport) {
    physicalCountReport.id = randomUUID()
  }

  @afterSave()
  @afterDelete()
  static async onPhysicalCountReportChange() {
    void PortalBadgesService.invalidate()
  }

  @belongsTo(() => User, { foreignKey: 'createdBy' })
  declare creator: BelongsTo<typeof User>

  @belongsTo(() => User, { foreignKey: 'countedBy' })
  declare counter: BelongsTo<typeof User>

  @manyToMany(() => Variation, {
    pivotTable: 'physical_count_report_items',
    localKey: 'id',
    pivotForeignKey: 'report_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'variation_id',
    pivotColumns: ['supply', 'quantity', 'time'],
    pivotTimestamps: true,
  })
  declare variations: ManyToMany<typeof Variation>

  @hasMany(() => PhysicalCountReportItem)
  declare items: HasMany<typeof PhysicalCountReportItem>

  @hasMany(() => PhysicalCountVariance)
  declare variances: HasMany<typeof PhysicalCountVariance>
}
