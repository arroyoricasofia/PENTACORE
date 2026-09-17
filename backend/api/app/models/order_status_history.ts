import { OrderStatusHistorySchema } from '#database/schema'
import { column, belongsTo, afterCreate, afterSave, afterDelete } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import CustomerOrder from '#models/customer_order'
import { PortalBadgesService } from '#services/portal_badges_service'
import db from '@adonisjs/lucid/services/db'

export default class OrderStatusHistory extends OrderStatusHistorySchema {
  @column()
  declare notes: string | null

  @belongsTo(() => CustomerOrder, {
    foreignKey: 'order_id',
  })
  declare customerOrder: BelongsTo<typeof CustomerOrder>

  @afterCreate()
  static async syncLatestStatus(history: OrderStatusHistory) {
    // Keep the denormalized latest_status column on customer_orders in sync.
    // This eliminates all correlated subqueries in the Releasing index query.
    const client = history.$trx ?? db
    await client
      .from('customer_orders')
      .where('id', history.orderId)
      .update({ latest_status: history.status })
  }

  @afterSave()
  @afterDelete()
  static async onOrderStatusChange() {
    void PortalBadgesService.invalidate()
  }
}
