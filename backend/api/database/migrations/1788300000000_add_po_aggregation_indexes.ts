import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('inventory_orders', (table) => {
      table.index(['warehouse_id', 'status', 'type'], 'idx_inventory_orders_wh_status_type')
    })

    this.schema.alterTable('inventory_order_items', (table) => {
      table.index(['inventory_order_id', 'variation_id'], 'idx_inventory_order_items_order_var')
    })
  }

  async down() {
    this.schema.alterTable('inventory_order_items', (table) => {
      table.dropIndex(['inventory_order_id', 'variation_id'], 'idx_inventory_order_items_order_var')
    })

    this.schema.alterTable('inventory_orders', (table) => {
      table.dropIndex(['warehouse_id', 'status', 'type'], 'idx_inventory_orders_wh_status_type')
    })
  }
}
