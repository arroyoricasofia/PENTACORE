import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'variation_attributes'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table
        .integer('variation_id')
        .unsigned()
        .references('product_variations.id')
        .onDelete('CASCADE')
      table
        .integer('attribute_value_id')
        .unsigned()
        .references('attribute_values.id')
        .onDelete('CASCADE')
      table.primary(['variation_id', 'attribute_value_id'])

      table.timestamp('created_at')
      table.timestamp('updated_at')
      table.timestamp('deleted_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
