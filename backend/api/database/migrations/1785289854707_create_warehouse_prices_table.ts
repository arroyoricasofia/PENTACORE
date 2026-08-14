import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'warehouse_prices'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table
        .integer('variation_id')
        .unsigned()
        .notNullable()
        .references('variations.id')
        .onDelete('CASCADE')
      table.uuid('warehouse_id').notNullable().references('warehouses.id').onDelete('CASCADE')
      table.decimal('price', 10, 2).unsigned().defaultTo(0).notNullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')
      table.primary(['variation_id', 'warehouse_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
