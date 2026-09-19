import { BaseSchema } from '@adonisjs/lucid/schema'
import { ItemClass, ProductUnit } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'categories'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.string('name').notNullable().unique()
      table.string('slug').notNullable().unique()
      table.enum('measurement', Object.values(ProductUnit)).notNullable()
      table.string('path').nullable()
      table.integer('increment').unsigned().notNullable().defaultTo(1)
      table.enu('item_class', Object.values(ItemClass)).notNullable().defaultTo(ItemClass.LIGHT)
      table.timestamp('created_at')
      table.timestamp('updated_at')
      table.timestamp('deleted_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
