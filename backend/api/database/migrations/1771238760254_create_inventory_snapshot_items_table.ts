// backend/api/database/migrations/1770791488401_create_inventory_snapshot_items_table.ts
import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'inventory_snapshot_items'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table
        .integer('snapshot_id')
        .unsigned()
        .references('inventory_snapshots.id')
        .onDelete('CASCADE')
      table.integer('variation_id').unsigned().references('variations.id').onDelete('CASCADE')
      table.integer('good').unsigned().defaultTo(0)
      table.integer('semi_damaged').unsigned().defaultTo(0)
      table.integer('damaged').unsigned().defaultTo(0)
      table.integer('reserved').unsigned().defaultTo(0)
      table.integer('critical_level').unsigned().defaultTo(0)
      table.integer('low_stock_level').unsigned().defaultTo(0)
      table.timestamp('created_at')

      table.unique(['snapshot_id', 'variation_id'])
      table.index(['snapshot_id', 'variation_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
