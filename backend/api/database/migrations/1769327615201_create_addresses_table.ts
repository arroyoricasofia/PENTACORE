import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'addresses'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary()
      table.uuid('user_id').references('users.id').nullable()
      table.integer('country_id').references('countries.id').notNullable()
      table.string('address_line').notNullable()
      table.string('city_municipality').notNullable()
      table.string('city_municipality_code').nullable()
      table.string('province').nullable()
      table.string('province_code').nullable()
      table.string('barangay').nullable()
      table.string('barangay_code').nullable()
      table.string('street').nullable()
      table.string('postal_code').nullable()

      table.timestamp('created_at', { useTz: true }).notNullable()

      table.index('user_id')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
