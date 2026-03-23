import { BaseSchema } from '@adonisjs/lucid/schema'
import { WarehouseReleaseQueueStatus } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'warehouse_release_queues'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.uuid('warehouse_id').references('warehouses.id').notNullable()
      table.uuid('customer_order_id').references('customer_orders.id').notNullable()
      table.integer('position').notNullable()
      table.enum('status', Object.values(WarehouseReleaseQueueStatus)).defaultTo('waiting')
      table.timestamp('started_at').nullable()
      table.timestamp('completed_at').nullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
