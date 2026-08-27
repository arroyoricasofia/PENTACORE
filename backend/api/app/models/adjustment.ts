import { DateTime } from 'luxon'
import {
  BaseModel,
  beforeCreate,
  afterSave,
  afterDelete,
  belongsTo,
  column,
  manyToMany,
  scope,
  hasMany,
} from '@adonisjs/lucid/orm'
import type { BelongsTo, ManyToMany, HasMany } from '@adonisjs/lucid/types/relations'
import { AdjustmentReason, AdjustmentStatus, FileResourceType } from '@pentacore/models'
import User from '#models/user'
import Warehouse from '#models/warehouse'
import Variation from '#models/variation'
import File from '#models/file'
import { randomUUID } from 'node:crypto'
import { PortalBadgesService } from '#services/portal_badges_service'

export default class Adjustment extends BaseModel {
  static selfAssignPrimaryKey = true

  @column({ isPrimary: true })
  declare id: string

  @column()
  declare name: string

  @column()
  declare warehouseId: string

  @column()
  declare createdBy: string

  @column()
  declare completedBy: string

  @column()
  declare warehouseSupervisor: string

  @column()
  declare reason: AdjustmentReason

  @column()
  declare details: string | null

  @column()
  declare status: AdjustmentStatus

  @column.dateTime({ autoCreate: true, serializeAs: null })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: null })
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

  @beforeCreate()
  static assignUuid(adjustment: Adjustment) {
    adjustment.id = randomUUID()
  }

  @afterSave()
  @afterDelete()
  static async onAdjustmentChange() {
    void PortalBadgesService.invalidate()
  }

  @belongsTo(() => Warehouse, { foreignKey: 'warehouseId' })
  declare warehouse: BelongsTo<typeof Warehouse>

  @belongsTo(() => User, { foreignKey: 'createdBy' })
  declare creator: BelongsTo<typeof User>

  @belongsTo(() => User, { foreignKey: 'completedBy' })
  declare completer: BelongsTo<typeof User>

  @belongsTo(() => User, { foreignKey: 'warehouseSupervisor' })
  declare supervisor: BelongsTo<typeof User>

  @manyToMany(() => Variation, {
    pivotTable: 'adjustment_items',
    localKey: 'id',
    pivotForeignKey: 'adjustment_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'variation_id',
    pivotColumns: ['supply', 'quantity'],
  })
  declare items: ManyToMany<typeof Variation>

  @hasMany(() => File, {
    foreignKey: 'resourceId',
    onQuery: (query) => query.where('resourceType', FileResourceType.ADJUSTMENT),
  })
  declare attachments: HasMany<typeof File>
}
