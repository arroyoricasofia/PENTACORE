import { BaseSchema } from '@adonisjs/lucid/schema'
import { WarehouseReleaseQueueStatus } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'warehouse_release_queues'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.uuid('warehouse_id').references('warehouses.id').notNullable()
      table
        .integer('customer_order_tracking_id')
        .references('customer_orders.tracking_id_number')
        .notNullable()
      table.increments('position', { primaryKey: false }).notNullable()
      table.enum('status', Object.values(WarehouseReleaseQueueStatus)).defaultTo('waiting')
      table.timestamp('started_at').nullable()
      table.timestamp('completed_at').nullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.index(['status', 'warehouse_id'])
    })

    this.defer(async () => {
      await this.db.rawQuery(`
      CREATE UNIQUE INDEX unique_active_queue
      ON ${this.tableName} (customer_order_tracking_id)
      WHERE status IN ('waiting', 'processing')
    `)
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
