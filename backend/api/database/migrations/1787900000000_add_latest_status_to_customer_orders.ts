import { BaseSchema } from '@adonisjs/lucid/schema'
import { CustomerOrderStatus } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'customer_orders'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.enum('latest_status', Object.values(CustomerOrderStatus)).nullable().defaultTo(null)

      table.index('latest_status', 'idx_customer_orders_latest_status')
    })

    // Backfill: set latest_status from the most recent order_status_histories row
    this.defer(async () => {
      await this.db.rawQuery(`
        UPDATE customer_orders co
        SET latest_status = (
          SELECT osh.status
          FROM order_status_histories osh
          WHERE osh.order_id = co.id
          ORDER BY osh.created_at DESC, osh.id DESC
          LIMIT 1
        )
      `)
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropIndex('latest_status', 'idx_customer_orders_latest_status')
      table.dropColumn('latest_status')
    })
  }
}
