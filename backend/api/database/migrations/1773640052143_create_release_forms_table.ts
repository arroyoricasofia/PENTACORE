import { BaseSchema } from '@adonisjs/lucid/schema'
import { CustomerOrderReleaseStatus } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'release_forms'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary()
      table.uuid('order_id').references('customer_orders.id').nullable()
      table
        .enum('status', Object.values(CustomerOrderReleaseStatus))
        .notNullable()
        .defaultTo(CustomerOrderReleaseStatus.PENDING)
      table.integer('release_number').notNullable()
      table.string('release_name').notNullable().unique()
      table.uuid('warehouse_id').references('warehouses.id').nullable()
      table.uuid('released_by').references('users.id').notNullable()
      table.uuid('checked_by').references('users.id').nullable()
      table.string('notes').nullable()
      table.jsonb('images').nullable()
      table.string('pdf_path').nullable()
      table.timestamp('created_at')

      table.index(['order_id', 'warehouse_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
