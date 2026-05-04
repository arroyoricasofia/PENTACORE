import { BaseSchema } from '@adonisjs/lucid/schema'
import { StockSourceType } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'warehouse_stock_batches'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')

      table
        .integer('warehouse_stock_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('warehouse_stocks')
        .onDelete('RESTRICT')

      table
        .uuid('supplier_id')
        .nullable()
        .references('id')
        .inTable('suppliers')
        .onDelete('RESTRICT')

      table
        .uuid('source_warehouse_id')
        .nullable()
        .references('id')
        .inTable('warehouses')
        .onDelete('RESTRICT')

      table.string('lot_number').notNullable()
      table.enum('source_type', Object.values(StockSourceType)).notNullable()
      table.integer('good').unsigned().notNullable().defaultTo(0)
      table.integer('semi_damaged').unsigned().notNullable().defaultTo(0)
      table.integer('damaged').unsigned().notNullable().defaultTo(0)

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').notNullable()

      table.index('warehouse_stock_id')
      table.index(['supplier_id', 'warehouse_stock_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
