import { BaseSchema } from '@adonisjs/lucid/schema'
import { ProductUnit } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'categories'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.string('name').notNullable().unique()
      table.string('slug').notNullable().unique()
      table
        .enum('measurement', Object.values(ProductUnit))
        .notNullable()
        .defaultTo(ProductUnit.NONE)
      table.string('path').nullable()
      table
        .integer('return_policy_id')
        .unsigned()
        .nullable()
        .references('return_policies.id')
        .onDelete('SET NULL')
      table.timestamp('created_at')
      table.timestamp('updated_at')
      table.timestamp('deleted_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
