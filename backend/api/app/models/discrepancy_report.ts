import { DiscrepancyReportSchema } from '#database/schema'
import {
  beforeCreate,
  afterSave,
  afterDelete,
  belongsTo,
  hasMany,
  manyToMany,
} from '@adonisjs/lucid/orm'
import Variation from '#models/variation'
import type { BelongsTo, HasMany, ManyToMany } from '@adonisjs/lucid/types/relations'
import DiscrepancyReportItem from '#models/discrepancy_report_item'
import { randomUUID } from 'node:crypto'
import User from '#models/user'
import Warehouse from '#models/warehouse'
import File from '#models/file'
import { FileResourceType } from '@pentacore/models'
import InventoryOrder from '#models/inventory_order'
import { PortalBadgesService } from '#services/portal_badges_service'

export default class DiscrepancyReport extends DiscrepancyReportSchema {
  static selfAssignPrimaryKey = true

  @beforeCreate()
  static assignUuid(discrepancyReport: DiscrepancyReport) {
    discrepancyReport.id = randomUUID()
  }

  @afterSave()
  @afterDelete()
  static async onDiscrepancyReportChange() {
    void PortalBadgesService.invalidate()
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

  @hasMany(() => File, {
    foreignKey: 'resourceId',
    onQuery: (query) => query.where('resourceType', FileResourceType.DISCREPANCY_REPORT),
  })
  declare attachments: HasMany<typeof File>

  @belongsTo(() => Warehouse)
  declare warehouse: BelongsTo<typeof Warehouse>

  @belongsTo(() => User, { foreignKey: 'createdBy' })
  declare creator: BelongsTo<typeof User>

  @belongsTo(() => User, { foreignKey: 'completedBy' })
  declare completer: BelongsTo<typeof User>

  @belongsTo(() => User, { foreignKey: 'warehouseSupervisor' })
  declare supervisor: BelongsTo<typeof User>

  @belongsTo(() => InventoryOrder)
  declare inventoryOrder: BelongsTo<typeof InventoryOrder>
}
