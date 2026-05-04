import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'product_images'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.integer('product_id').references('products.id').notNullable()
      table.string('image_url').notNullable()
      table.integer('order').notNullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.index('product_id')
    })

    this.schema.alterTable('products', (table) => {
      table.integer('default_image').unsigned().references('product_images.id').onDelete('SET NULL')

      table.index('default_image')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
