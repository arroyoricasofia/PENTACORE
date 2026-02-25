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

      table.timestamp('received_at').notNullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').notNullable()
    })

    this.schema.alterTable(this.tableName, (table) => {
      table.index(['warehouse_stock_id', 'received_at'], 'idx_wsb_stock_received')
      table.index(['supplier_id'], 'idx_wsb_supplier')
      table.index(['source_warehouse_id'], 'idx_wsb_source_warehouse')
    })

    this.schema.raw(
      `
  ALTER TABLE warehouse_stock_batches
  ADD CONSTRAINT chk_batch_source CHECK (
    (source_type = 'purchase' AND supplier_id IS NOT NULL AND source_warehouse_id IS NULL)
    OR
    (source_type = 'transfer' AND source_warehouse_id IS NOT NULL AND supplier_id IS NULL)
  )
`
    )
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
