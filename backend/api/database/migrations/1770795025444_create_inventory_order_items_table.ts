import { BaseSchema } from '@adonisjs/lucid/schema'
import { SupplyType } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'inventory_order_items'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table
        .uuid('inventory_order_id')
        .notNullable()
        .references('inventory_orders.id')
        .onDelete('CASCADE')
      table
        .integer('variation_id')
        .unsigned()
        .notNullable()
        .references('variations.id')
        .onDelete('RESTRICT')
      table.integer('expected_amount').notNullable()
      table.enum('supply', Object.values(SupplyType))
      table.integer('received').defaultTo(0)
      table.integer('received_damaged').defaultTo(0)
      table.integer('received_semi_damaged').defaultTo(0)
      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.index('inventory_order_id')
      table.index('variation_id')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
