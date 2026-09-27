import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'undelivered_purchase_order_items'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')

      table.uuid('supplier_id').references('suppliers.id').notNullable()

      table
        .integer('variation_id')
        .notNullable()
        .unsigned()
        .references('variations.id')
        .onDelete('CASCADE')
      table.integer('quantity').notNullable()

      table.timestamp('created_at')
      table.timestamp('updated_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
