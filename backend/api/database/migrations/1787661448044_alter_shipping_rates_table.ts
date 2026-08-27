import { BaseSchema } from '@adonisjs/lucid/schema'
import { DeliveryMethod, ItemClass } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'shipping_rates'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropForeign(['shipping_zone_id'])
      table.dropColumn('shipping_zone_id')
      table.dropColumn('delivery_method')
      table.dropColumn('delivery_cost')
      table.uuid('warehouse_id').notNullable().references('warehouses.id').onDelete('CASCADE')
      table
        .integer('zone_id')
        .unsigned()
        .references('id')
        .inTable('shipping_zones')
        .onDelete('CASCADE')
      table.decimal('cost', 10, 2).notNullable().defaultTo(0)
      table.enum('item_class', Object.values(ItemClass)).notNullable().defaultTo(ItemClass.LIGHT)

      table.unique(['warehouse_id', 'zone_id', 'item_class'])
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.enum('delivery_method', Object.values(DeliveryMethod)).notNullable()
      table.decimal('delivery_cost', 10, 2).notNullable().defaultTo(0)
      table.dropColumn('cost')
      table.dropColumn('zone_id')
      table.dropColumn('warehouse_id')
      table.dropColumn('item_class')
    })
  }
}
