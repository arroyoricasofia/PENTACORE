import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'transfer_orders'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table
        .uuid('inventory_order_id')
        .unsigned()
        .notNullable()
        .references('inventory_orders.id')
        .onDelete('CASCADE')
      table.uuid('from_warehouse_id').notNullable().references('warehouses.id').onDelete('CASCADE')
      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.index('inventory_order_id')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
