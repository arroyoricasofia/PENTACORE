import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'user_addresses'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.uuid('user_id').notNullable().references('users.id').onDelete('CASCADE')
      table.boolean('is_active').defaultTo(true)
      table.string('address').notNullable()
      table.integer('country_id').references('countries.id').notNullable()
      table.integer('city_id').references('cities.id').notNullable()
      table.integer('province_id').references('provinces.id').notNullable()
      table.timestamp('created_at', { useTz: true }).notNullable()
      table.timestamp('updated_at', { useTz: true }).notNullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
