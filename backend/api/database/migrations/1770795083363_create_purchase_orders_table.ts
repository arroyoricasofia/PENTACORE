import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'purchase_orders'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table
        .uuid('inventory_order_id')
        .unsigned()
        .notNullable()
        .references('inventory_orders.id')
        .onDelete('CASCADE')
      table.uuid('supplier_id').notNullable().references('suppliers.id').onDelete('CASCADE')
      table
        .integer('budgeting_id')
        .unsigned()
        .notNullable()
        .references('budgetings.id')
        .onDelete('CASCADE')
      table.timestamp('created_at')
      table.timestamp('updated_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
