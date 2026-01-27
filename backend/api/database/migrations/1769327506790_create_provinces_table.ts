import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'provinces'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.integer('city_id').references('cities.id').onDelete('CASCADE').notNullable()
      table.string('province_name').notNullable()
      table.string('postal_code').notNullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
