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

      table.uuid('thumbnail_file_id').nullable().references('files.id').onDelete('SET NULL')

      table
        .integer('default_variation_id')
        .unsigned()
        .references('variations.id')
        .nullable()
        .onDelete('SET NULL')

      table.index('associated_variation_id')
      table.index('thumbnail_file_id')
      table.index('default_variation_id')
    })
  }

  async down() {
    this.schema.alterTable('products', (table) => {
      table.dropColumn('associated_variation_id')
      table.dropColumn('thumbnail_file_id')
      table.dropColumn('default_variation_id')
    })
  }
}
