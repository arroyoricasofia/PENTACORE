import { BaseSchema } from '@adonisjs/lucid/schema'
import { ProductType } from '@pentacore/models'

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
        .onDelete('SET NULL')

      table.string('slug').notNullable().unique()
      table.enum('type', Object.values(ProductType)).notNullable().defaultTo(ProductType.SLOW)
      table.string('name').notNullable()
      table.text('description').nullable()
      table
        .integer('return_policy_id')
        .unsigned()
        .nullable()
        .references('return_policies.id')
        .onDelete('SET NULL')
      table.timestamp('created_at')
      table.timestamp('updated_at')
      table.timestamp('deleted_at').nullable()
      table.integer('increment').nullable().defaultTo(1)

      table.index('category_id')
      table.index('sub_category_id')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
