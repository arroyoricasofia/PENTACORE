import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'customer_orders'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('shipping_city_code', 20).nullable()
      table.uuid('shipping_address_id').references('addresses.id').onDelete('SET NULL').nullable()
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('shipping_city_code')
      table.dropColumn('shipping_address_id')
    })
  }
}
