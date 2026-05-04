import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'sub_categories'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table
        .integer('category_id')
        .nullable()
        .unsigned()
        .references('categories.id')
        .onDelete('CASCADE')
      table.string('name').notNullable()
      table.string('slug').notNullable().unique()
      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.index('category_id')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
