import { BaseSchema } from '@adonisjs/lucid/schema'
import { InventoryOrderStatus, InventoryOrderType, ReceivingStatus } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'inventory_orders'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary()
      table.string('name').unique()
      table.enum('type', Object.values(InventoryOrderType))
      table.enum('status', Object.values(InventoryOrderStatus))
      table.date('expected_delivery_date')
      table.integer('pallets').unsigned().defaultTo(0)
      table.dateTime('completed_at').nullable()
      table.uuid('warehouse_id').unsigned().references('warehouses.id').onDelete('CASCADE')
      table.string('note').nullable()
      table.integer('expected_pallets').unsigned().nullable()
      table.integer('received_pallets').unsigned().nullable()
      table.uuid('created_by').references('users.id').onDelete('SET NULL').notNullable()
      table.uuid('verified_by').references('users.id').onDelete('SET NULL')
      table.enum('receiving_status', Object.values(ReceivingStatus)).nullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.index('warehouse_id')
      table.index(['status', 'type', 'created_at'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
