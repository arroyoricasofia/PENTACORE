import { BaseSchema } from '@adonisjs/lucid/schema'
import { DeliveryMethod } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'shipping_rates'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.enum('delivery_method', Object.values(DeliveryMethod)).notNullable()
      table.integer('shipping_zone_id').references('shipping_zones.id').notNullable()
      table.decimal('delivery_cost', 10, 2).notNullable().defaultTo(0)

      table.timestamp('created_at')
      table.timestamp('updated_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
