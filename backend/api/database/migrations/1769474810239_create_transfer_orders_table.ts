import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'transfer_orders'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table
        .uuid('warehouse_order_number')
        .notNullable()
        .unique()
        .references('warehouse_orders.id')
        .onDelete('CASCADE')
      table.uuid('from_warehouse_id').notNullable().references('warehouses.id').onDelete('CASCADE')
      table.uuid('to_warehouse_id').notNullable().references('warehouses.id').onDelete('CASCADE')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
