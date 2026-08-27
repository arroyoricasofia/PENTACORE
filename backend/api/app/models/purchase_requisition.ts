import { PurchaseRequisitionSchema } from '#database/schema'
import {
  belongsTo,
  hasMany,
  hasOne,
  beforeCreate,
  afterSave,
  afterDelete,
  column,
} from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany, HasOne } from '@adonisjs/lucid/types/relations'
import Warehouse from '#models/warehouse'
import User from '#models/user'
import PurchaseRequisitionItem from '#models/purchase_requisition_item'
import PurchaseOrder from '#models/purchase_order'
import Supplier from '#models/supplier'
import { randomUUID } from 'node:crypto'
import { PurchaseOrderType } from '@pentacore/models'
import { PortalBadgesService } from '#services/portal_badges_service'

export default class PurchaseRequisition extends PurchaseRequisitionSchema {
  static selfAssignPrimaryKey = true

  @column()
  declare type: PurchaseOrderType

  @beforeCreate()
  static assignUuid(requisition: PurchaseRequisition) {
    requisition.id = randomUUID()
  }

  @afterSave()
  @afterDelete()
  static async onPurchaseRequisitionChange() {
    void PortalBadgesService.invalidate()
  }

  @belongsTo(() => Warehouse)
  declare warehouse: BelongsTo<typeof Warehouse>

  @belongsTo(() => Supplier)
  declare supplier: BelongsTo<typeof Supplier>

  @belongsTo(() => User, { foreignKey: 'createdBy' })
  declare creator: BelongsTo<typeof User>

  @hasMany(() => PurchaseRequisitionItem)
  declare items: HasMany<typeof PurchaseRequisitionItem>

  @hasOne(() => PurchaseOrder)
  declare purchaseOrder: HasOne<typeof PurchaseOrder>
}
