import { BaseSchema } from '@adonisjs/lucid/schema'
import { WarehouseOrderStatus, WarehouseOrderType } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'warehouse_orders'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary().defaultTo(this.raw('uuid_generate_v4()'))
      table.string('order_id').unique().notNullable()
      table.date('expected_delivery_date').notNullable()
      table.datetime('delivered_at').nullable()
      table.enum('type', Object.values(WarehouseOrderType)).notNullable()
      table.enum('status', Object.values(WarehouseOrderStatus)).notNullable()
      table.uuid('warehouse_id').notNullable().references('warehouses.id').onDelete('CASCADE')
      table.text('note').nullable()
      table.uuid('verified_by').nullable().references('users.id').onDelete('SET NULL')
      table.timestamp('updated_at')
      table.timestamp('created_at')
      table.timestamp('deleted_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
