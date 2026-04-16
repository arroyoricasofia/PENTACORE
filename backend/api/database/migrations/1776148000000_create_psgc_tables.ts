import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected provincesTable = 'psgc_provinces'
  protected citiesTable = 'psgc_cities_municipalities'

  async up() {
    this.schema.createTable(this.provincesTable, (table) => {
      table.string('code').primary()
      table.string('name').notNullable().index()
      table.string('region').notNullable()
      table.timestamp('synced_at', { useTz: true }).notNullable()
    })

    this.schema.createTable(this.citiesTable, (table) => {
      table.string('code').primary()
      table.string('name').notNullable().index()
      table.string('type').notNullable()
      table
        .string('province_code')
        .references('psgc_provinces.code')
        .nullable()
        .onDelete('SET NULL')
      table.string('province').nullable()
      table.timestamp('synced_at', { useTz: true }).notNullable()
    })
  }

  async down() {
    this.schema.dropTable(this.citiesTable)
    this.schema.dropTable(this.provincesTable)
  }
}
