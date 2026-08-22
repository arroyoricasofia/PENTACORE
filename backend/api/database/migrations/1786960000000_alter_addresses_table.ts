import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'addresses'

  async up() {
    this.schema.raw(
      `UPDATE ${this.tableName} SET city_municipality = '' WHERE city_municipality IS NULL`
    )

    this.schema.alterTable(this.tableName, (table) => {
      table.string('city_municipality').notNullable().alter()
      table.string('province').nullable().alter()
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('city_municipality').nullable().alter()
      table.string('province').nullable().alter()
    })
  }
}
