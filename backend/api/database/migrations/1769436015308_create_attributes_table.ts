import { BaseSchema } from '@adonisjs/lucid/schema'
import { Measurement } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'attributes'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.string('name').notNullable()
      table.enum('measurement', Object.values(Measurement)).nullable()
      table.integer('category_id').unsigned().references('categories.id').onDelete('CASCADE')
      table.timestamp('created_at')
      table.timestamp('updated_at')
      table.timestamp('deleted_at').nullable()

      table.index('category_id')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
