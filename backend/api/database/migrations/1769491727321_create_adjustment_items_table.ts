import { BaseSchema } from '@adonisjs/lucid/schema'
import { SupplyType } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'adjustment_items'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('adjustment_id').references('adjustments.id').notNullable().onDelete('CASCADE')
      table
        .integer('product_variation_id')
        .unsigned()
        .references('product_variations.id')
        .notNullable()
      table.enum('supply', Object.values(SupplyType)).notNullable()
      table.primary(['adjustment_id', 'product_variation_id', 'supply'])
      table.integer('quantity').notNullable().defaultTo(0)

      table.timestamp('created_at')
      table.timestamp('updated_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
