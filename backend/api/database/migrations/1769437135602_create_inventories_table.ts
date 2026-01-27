import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'inventories'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table
        .integer('variation_id')
        .unsigned()
        .notNullable()
        .references('product_variations.id')
        .onDelete('CASCADE')
      table.uuid('warehouse_id').notNullable().references('warehouses.id').onDelete('CASCADE')
      table.integer('floor').defaultTo(0)
      table.integer('critical_stock_level').defaultTo(0)
      table.integer('usable_supply').defaultTo(0)
      table.integer('damaged').defaultTo(0)
      table.integer('semi_damaged').defaultTo(0)
      table.timestamp('created_at')
      table.timestamp('updated_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
