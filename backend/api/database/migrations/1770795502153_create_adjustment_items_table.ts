import { BaseSchema } from '@adonisjs/lucid/schema'
import { SupplyType } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'adjustment_items'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.uuid('adjustment_id').references('adjustments.id').onDelete('CASCADE')
      table.integer('variation_id').references('variations.id').onDelete('CASCADE')
      table.enum('supply', Object.values(SupplyType))
      table.integer('quantity').notNullable()

      table.timestamp('created_at')
      table.timestamp('updated_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
