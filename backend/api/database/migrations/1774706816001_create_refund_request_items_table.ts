import { BaseSchema } from '@adonisjs/lucid/schema'
import { SupplyType } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'refund_request_items'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.bigIncrements('id').primary()
      table
        .bigInteger('refund_request_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('refund_requests')
        .onDelete('CASCADE')
      table
        .bigInteger('order_item_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('customer_order_items')
      table.enum('condition', Object.values(SupplyType)).nullable() // SupplyType: good | semi damaged | damaged
      table.boolean('is_restocked').defaultTo(false).notNullable()
      table.integer('quantity').notNullable()
      table.decimal('refund_amount', 12, 2).notNullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').notNullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
