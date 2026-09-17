import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('release_forms', (table) => {
      table
        .uuid('inventory_order_id')
        .references('inventory_orders.id')
        .onDelete('SET NULL')
        .nullable()

      table.index(['inventory_order_id', 'warehouse_id'])
    })

    this.schema.alterTable('release_items', (table) => {
      table
        .integer('inventory_order_item_id')
        .references('inventory_order_items.id')
        .onDelete('SET NULL')
        .nullable()

      table.integer('order_item_id').nullable().alter()

      table.index(['release_form_id', 'inventory_order_item_id'])
    })
  }

  async down() {
    this.schema.alterTable('release_items', (table) => {
      table.dropIndex(['release_form_id', 'inventory_order_item_id'])
      table.dropColumn('inventory_order_item_id')
      table.integer('order_item_id').notNullable().alter()
    })

    this.schema.alterTable('release_forms', (table) => {
      table.dropIndex(['inventory_order_id', 'warehouse_id'])
      table.dropColumn('inventory_order_id')
    })
  }
}
