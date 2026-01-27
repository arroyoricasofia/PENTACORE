import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'countries'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.string('country_code', 2).notNullable().unique()
      table.string('name', 100).notNullable()
      table.string('official_name', 150)
      table.string('phone-prefix', 5).notNullable()
      table.string('currency', 50).notNullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
