import { BaseSchema } from '@adonisjs/lucid/schema'
import { Measurement } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'products'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.integer('category_id').unsigned().references('categories.id').onDelete('CASCADE')
      table
        .integer('sub_category_id')
        .unsigned()
        .references('sub_categories.id')
        .nullable()
        .onDelete('CASCADE')

      table.string('slug').notNullable().unique()
      table.string('name').notNullable()
      table.text('description').nullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')
      table.timestamp('deleted_at').nullable()
      table.enum('measurement', Object.values(Measurement)).notNullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
