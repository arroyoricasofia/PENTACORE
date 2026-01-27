import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'product_image_attributes'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table
        .integer('product_image_id')
        .unsigned()
        .references('product_images.id')
        .onDelete('CASCADE')
      table
        .integer('attribute_value_id')
        .unsigned()
        .references('attribute_values.id')
        .onDelete('CASCADE')
      table.primary(['product_image_id', 'attribute_value_id'])
      table.timestamp('created_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
