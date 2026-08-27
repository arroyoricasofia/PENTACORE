import { RefundRequestSchema } from '#database/schema'
import CustomerOrder from '#models/customer_order'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import { belongsTo, hasMany, column, afterSave, afterDelete } from '@adonisjs/lucid/orm'
import RefundRequestItem from '#models/refund_request_item'
import User from '#models/user'
import Warehouse from '#models/warehouse'
import InventoryOrder from '#models/inventory_order'
import File from '#models/file'
import { PortalBadgesService } from '#services/portal_badges_service'

export default class RefundRequest extends RefundRequestSchema {
  @afterSave()
  @afterDelete()
  static async onRefundRequestChange() {
    void PortalBadgesService.invalidate()
  }

  @belongsTo(() => CustomerOrder, {
    foreignKey: 'orderId',
  })
  declare order: BelongsTo<typeof CustomerOrder>

  @belongsTo(() => User, {
    foreignKey: 'customerId',
  })
  declare customer: BelongsTo<typeof User>

  @belongsTo(() => User, {
    foreignKey: 'reviewedBy',
  })
  declare reviewer: BelongsTo<typeof User>

  @belongsTo(() => User, {
    foreignKey: 'receivedBy',
  })
  declare receiver: BelongsTo<typeof User>

  @belongsTo(() => User, {
    foreignKey: 'payoutConfirmedBy',
  })
  declare payoutConfirmedByUser: BelongsTo<typeof User>

  @column()
  declare warehouseId: string | null

  @belongsTo(() => Warehouse, {
    foreignKey: 'warehouseId',
  })
  declare warehouse: BelongsTo<typeof Warehouse>

  @hasMany(() => RefundRequestItem, {
    foreignKey: 'refundRequestId',
  })
  declare items: HasMany<typeof RefundRequestItem>

  @column()
  declare returnOrderId: string | null

  @belongsTo(() => InventoryOrder, {
    foreignKey: 'returnOrderId',
  })
  declare returnOrder: BelongsTo<typeof InventoryOrder>

  @hasMany(() => File, {
    foreignKey: 'resourceId',
    onQuery: (query) => query.where('resourceType', 'refund_request'),
  })
  declare imagesRelation: HasMany<typeof File>
}
