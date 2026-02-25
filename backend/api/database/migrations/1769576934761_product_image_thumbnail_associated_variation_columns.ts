import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('products', (table) => {
      table
        .integer('associated_variation_id')
        .unsigned()
        .nullable()
        .references('variations.id')
        .onDelete('CASCADE')

      table
        .integer('thumbnail_image_id')
        .unsigned()
        .nullable()
        .references('product_images.id')
        .onDelete('SET NULL')

      table
        .integer('default_variation_id')
        .unsigned()
        .references('variations.id')
        .nullable()
        .onDelete('SET NULL')
    })
  }

  async down() {
    this.schema.alterTable('products', (table) => {
      table.dropColumn('associated_variation_id')
    })
  }
}
