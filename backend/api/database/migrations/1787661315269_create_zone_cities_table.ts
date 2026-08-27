import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'zone_cities'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table
        .integer('zone_id')
        .unsigned()
        .references('id')
        .inTable('shipping_zones')
        .onDelete('CASCADE')
      table
        .string('city_code')
        .references('code')
        .inTable('psgc_cities_municipalities')
        .onUpdate('CASCADE')
        .onDelete('RESTRICT')

      table.timestamp('created_at')
      table.timestamp('updated_at')
      table.unique(['zone_id', 'city_code'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
