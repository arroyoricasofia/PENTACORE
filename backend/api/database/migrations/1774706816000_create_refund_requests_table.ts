import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'refund_requests'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.bigIncrements('id').primary()
      table
        .uuid('order_id')
        .notNullable()
        .references('id')
        .inTable('customer_orders')
        .onDelete('CASCADE')
      table.uuid('customer_id').notNullable().references('id').inTable('users')
      table.string('refund_type').notNullable()
      table.string('status').notNullable().defaultTo('pending')
      table.uuid('warehouse_id').nullable().references('id').inTable('warehouses')
      table.text('reason').notNullable()
      table.decimal('total_refund', 12, 2).nullable()
      table.string('refund_method').nullable()
      table.uuid('received_by').nullable().references('id').inTable('users')
      table.timestamp('received_at').nullable()
      table.uuid('payout_confirmed_by').nullable().references('id').inTable('users')
      table.timestamp('payout_confirmed_at').nullable()
      table.string('return_tracking_number').nullable()
      table.string('return_courier').nullable()
      table.uuid('reviewed_by').nullable().references('id').inTable('users')
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').notNullable()

      table.index(['status', 'created_at'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
