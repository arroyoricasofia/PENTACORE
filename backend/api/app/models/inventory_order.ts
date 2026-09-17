import {
  BaseModel,
  beforeCreate,
  afterSave,
  afterDelete,
  belongsTo,
  column,
  hasMany,
  hasOne,
  manyToMany,
} from '@adonisjs/lucid/orm'
import {
  InventoryOrderStatus,
  InventoryOrderType,
  ReceivingStatus,
  FileResourceType,
} from '@pentacore/models'
import type { BelongsTo, HasMany, HasOne, ManyToMany } from '@adonisjs/lucid/types/relations'
import User from '#models/user'
import Variation from '#models/variation'
import { randomUUID } from 'node:crypto'
import PurchaseOrder from '#models/purchase_order'
import TransferOrder from '#models/transfer_order'
import InventoryOrderItem from '#models/inventory_order_item'
import Warehouse from '#models/warehouse'
import RefundRequest from '#models/refund_request'
import DiscrepancyReport from '#models/discrepancy_report'
import ReleaseForm from '#models/release_form'
import File from '#models/file'
import { PortalBadgesService } from '#services/portal_badges_service'
import { DateTime } from 'luxon'

export default class InventoryOrder extends BaseModel {
  @column({ isPrimary: true })
  declare id: string

  @column()
  declare name: string

  @column()
  declare type: InventoryOrderType

  @column()
  declare status: InventoryOrderStatus

  @column()
  declare expectedDeliveryDate: Date

  @column.dateTime()
  declare completedAt: DateTime | null

  @column.dateTime()
  declare receivedAt: DateTime | null

  @column()
  declare warehouseId: string

  @column()
  declare note: string | null

  @column()
  declare createdBy: string

  @column()
  declare verifiedBy: string | null

  @column()
  declare receivingStatus: ReceivingStatus | null

  @column()
  declare expectedPallets: number | null

  @column()
  declare expectedContainers: number | null

  @column()
  declare receivedPallets: number | null

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: null })
  declare updatedAt: DateTime

  @beforeCreate()
  static assignUuid(inventoryOrder: InventoryOrder) {
    inventoryOrder.id = randomUUID()
  }

  @afterSave()
  @afterDelete()
  static async onInventoryOrderChange() {
    void PortalBadgesService.invalidate()
  }

  @belongsTo(() => User, { foreignKey: 'createdBy' })
  declare creator: BelongsTo<typeof User>

  @belongsTo(() => User, { foreignKey: 'verifiedBy' })
  declare verifier: BelongsTo<typeof User>

  @belongsTo(() => Warehouse)
  declare warehouse: BelongsTo<typeof Warehouse>

  @hasOne(() => RefundRequest, { foreignKey: 'returnOrderId' })
  declare refundRequest: HasOne<typeof RefundRequest>

  @manyToMany(() => Variation, {
    pivotTable: 'inventory_order_items',
    localKey: 'id',
    pivotForeignKey: 'inventory_order_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'variation_id',
    pivotColumns: [
      'supply',
      'expected_amount',
      'received',
      'received_damaged',
      'received_semi_damaged',
    ],
    pivotTimestamps: true,
  })
  declare variations: ManyToMany<typeof Variation>

  @manyToMany(() => User, {
    pivotTable: 'inventory_order_staff',
    localKey: 'id',
    pivotForeignKey: 'inventory_order_id',
    relatedKey: 'id',
    pivotRelatedForeignKey: 'user_id',
    pivotTimestamps: {
      createdAt: true,
      updatedAt: false,
    },
  })
  declare staff: ManyToMany<typeof User>

  @hasOne(() => PurchaseOrder, { foreignKey: 'inventoryOrderId' })
  declare purchaseOrder: HasOne<typeof PurchaseOrder>

  @hasOne(() => TransferOrder, { foreignKey: 'inventoryOrderId' })
  declare transferOrder: HasOne<typeof TransferOrder>

  @hasMany(() => InventoryOrderItem, { foreignKey: 'inventoryOrderId' })
  declare items: HasMany<typeof InventoryOrderItem>

  @hasMany(() => DiscrepancyReport, { foreignKey: 'inventoryOrderId' })
  declare discrepancyReports: HasMany<typeof DiscrepancyReport>

  @hasMany(() => ReleaseForm, { foreignKey: 'inventoryOrderId' })
  declare releaseForms: HasMany<typeof ReleaseForm>

  @hasMany(() => File, {
    foreignKey: 'resourceId',
    onQuery: (query) => query.where('resourceType', FileResourceType.INVENTORY_ORDER),
  })
  declare attachments: HasMany<typeof File>
}
