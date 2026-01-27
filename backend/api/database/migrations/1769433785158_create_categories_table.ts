import { BaseSchema } from '@adonisjs/lucid/schema'
import { Measurement } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'categories'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.string('name').notNullable().unique()
      table.string('slug').notNullable().unique()
      table
        .integer('parent_id')
        .nullable()
        .unsigned()
        .references('id')
        .inTable(this.tableName)
        .onDelete('SET NULL')
      table.string('path')
      table.enum('measurement', Object.values(Measurement)).notNullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')
      table.timestamp('deleted_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
