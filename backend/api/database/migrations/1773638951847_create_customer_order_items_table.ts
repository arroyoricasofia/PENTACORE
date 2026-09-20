import { BaseSchema } from '@adonisjs/lucid/schema'
import { SupplyType } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'customer_order_items'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.uuid('order_id').references('customer_orders.id').onDelete('CASCADE')
      table.integer('variation_id').references('variations.id').onDelete('CASCADE')
      table.enum('supply', Object.values(SupplyType)).notNullable().defaultTo(SupplyType.GOOD)
      table.integer('quantity').unsigned().notNullable()
      table.integer('released_quantity').notNullable().defaultTo(0)
      table.integer('allocated_quantity').notNullable().defaultTo(0)
      table.decimal('unit_price', 10, 2).notNullable()
      table.decimal('unit_cost', 10, 2).nullable()
      table.string('cost_source', 32).nullable()
      table.string('cost_source_id', 36).nullable()
      table.decimal('subtotal', 10, 2).notNullable() // total before discount
      table.decimal('discount_total', 10, 2).notNullable()
      table.decimal('total_amount', 10, 2).notNullable() // after discount price
      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.index(['order_id', 'variation_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
