import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'refund_requests'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table
        .uuid('return_order_id')
        .nullable()
        .references('id')
        .inTable('inventory_orders')
        .onDelete('SET NULL')
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropForeign(['return_order_id'])
      table.dropColumn('return_order_id')
    })
  }
}
