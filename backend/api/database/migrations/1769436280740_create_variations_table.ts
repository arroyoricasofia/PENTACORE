import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'variations'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.integer('product_id').notNullable().references('products.id').onDelete('CASCADE')
      table.string('name').notNullable().unique()
      table.string('sku').notNullable().unique()
      table.boolean('is_available').defaultTo(false)
      table.decimal('price', 10, 2).unsigned().defaultTo(0).notNullable()
      table.decimal('srp', 10, 2).unsigned().nullable()
      table
        .integer('image_id')
        .unsigned()
        .references('product_images.id')
        .onDelete('SET NULL')
        .nullable()
      table.boolean('for_review').defaultTo(false)
      table.timestamp('created_at')
      table.timestamp('updated_at')
      table.timestamp('deleted_at')

      table.index('product_id')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
