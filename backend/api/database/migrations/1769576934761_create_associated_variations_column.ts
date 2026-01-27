import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {

  async up() {
    this.schema.alterTable('products', (table) => {
      table
        .integer('associated_variation_id')
        .unsigned()
        .references('product_variations.id')
        .onDelete('CASCADE')
    })
  }

  async down() {
    this.schema.alterTable('products', (table) => {
      table.dropColumn('associated_variation_id')
    })
  }
}
