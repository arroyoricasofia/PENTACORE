import { BaseSchema } from '@adonisjs/lucid/schema'
import { StockMovementReference, StockMovementTransaction, SupplyType } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'stock_movements'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table
        .integer('variation_id')
        .unsigned()
        .notNullable()
        .references('variations.id')
        .onDelete('CASCADE')
      table.uuid('warehouse_id').notNullable().references('warehouses.id').onDelete('CASCADE')
      table.enum('supply', Object.values(SupplyType)).notNullable()
      table.enum('transaction_type', Object.values(StockMovementTransaction)).notNullable()
      table.integer('quantity').notNullable()
      table.integer('previous_quantity').notNullable()
      table.integer('new_quantity').notNullable()
      table.enum('reference_type', Object.values(StockMovementReference)).notNullable()
      table.string('reference_id').notNullable()
      table.timestamp('created_at')

      table.index('variation_id')
      table.index('warehouse_id')
      table.index(['warehouse_id', 'created_at'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
