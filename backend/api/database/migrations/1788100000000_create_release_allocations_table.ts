import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'release_allocations'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table
        .integer('release_item_id')
        .unsigned()
        .notNullable()
        .references('release_items.id')
        .onDelete('CASCADE')
      table
        .integer('order_item_id')
        .unsigned()
        .notNullable()
        .references('customer_order_items.id')
        .onDelete('CASCADE')
      table
        .integer('inventory_order_item_id')
        .unsigned()
        .notNullable()
        .references('inventory_order_items.id')
        .onDelete('RESTRICT')
      table.integer('quantity').unsigned().notNullable()
      table.timestamp('created_at')
      table.index('order_item_id')
      table.index('inventory_order_item_id')
      table.unique(['release_item_id', 'inventory_order_item_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
