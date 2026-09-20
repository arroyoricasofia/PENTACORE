import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'warehouse_stocks'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.uuid('warehouse_id').unsigned().references('warehouses.id').onDelete('CASCADE')
      table.integer('variation_id').unsigned().references('variations.id').onDelete('CASCADE')
      table.boolean('is_active').defaultTo(false)
      table.integer('critical_level').unsigned().defaultTo(0)
      table.integer('low_stock_level').unsigned().defaultTo(0)
      table.integer('buffer_stock').unsigned().defaultTo(0).notNullable()
      table.integer('reserved').unsigned().defaultTo(0)
      table.integer('good').unsigned().defaultTo(0)
      table.integer('semi_damaged').unsigned().defaultTo(0)
      table.integer('damaged').unsigned().defaultTo(0)
      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.index('variation_id')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
