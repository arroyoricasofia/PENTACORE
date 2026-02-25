import { BaseSchema } from '@adonisjs/lucid/schema'
import { Measurement } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'variation_attributes'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.integer('variation_id').unsigned().references('variations.id').onDelete('CASCADE')
      table
        .integer('attribute_value_id')
        .unsigned()
        .references('attribute_values.id')
        .onDelete('CASCADE')
      table.enum('measurement', Object.values(Measurement)).notNullable()
      table.primary(['variation_id', 'attribute_value_id'])

      table.timestamp('created_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
