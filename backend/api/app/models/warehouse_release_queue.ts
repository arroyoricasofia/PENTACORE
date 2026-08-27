import { WarehouseReleaseQueueSchema } from '#database/schema'
import Warehouse from '#models/warehouse'
import CustomerOrder from '#models/customer_order'
import { beforeCreate, afterSave, afterDelete, belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import { PortalBadgesService } from '#services/portal_badges_service'

export default class WarehouseReleaseQueue extends WarehouseReleaseQueueSchema {
  @beforeCreate()
  static async assignPosition(entry: WarehouseReleaseQueue) {
    const last = await WarehouseReleaseQueue.query()
      .where('warehouseId', entry.warehouseId)
      .orderBy('position', 'desc')
      .first()

    entry.position = last ? last.position + 1 : 1
  }

  @afterSave()
  @afterDelete()
  static async onReleaseQueueChange() {
    void PortalBadgesService.invalidate()
  }

  @belongsTo(() => Warehouse)
  declare warehouse: BelongsTo<typeof Warehouse>

  @belongsTo(() => CustomerOrder, {
    foreignKey: 'customerOrderTrackingId',
    localKey: 'trackingIdNumber',
  })
  declare order: BelongsTo<typeof CustomerOrder>
}
