import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'attribute_values'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.integer('attribute_id').unsigned().references('attributes.id').onDelete('CASCADE')
      table.string('value').notNullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')
      table.timestamp('deleted_at').nullable()

      table.unique(['attribute_id', 'value'])

      table.index('attribute_id')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
