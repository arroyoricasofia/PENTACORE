import { BaseSchema } from '@adonisjs/lucid/schema'
import { DiscrepancyReportReason, DiscrepancyReportStatus } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'discrepancy_reports'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary()
      table
        .uuid('inventory_order_id')
        .unsigned()
        .nullable()
        .references('inventory_orders.id')
        .onDelete('SET NULL')
      table.integer('pallet').unsigned().nullable()
      table.enum('reason', Object.values(DiscrepancyReportReason)).notNullable()
      table.uuid('warehouse_id').references('warehouses.id').notNullable()
      table.string('description').defaultTo('')
      table.string('status').defaultTo(DiscrepancyReportStatus.PENDING)
      table.uuid('created_by').references('users.id').notNullable()
      table.uuid('warehouse_supervisor').references('users.id').notNullable()
      table.uuid('completed_by').references('users.id')
      table.string('remarks').defaultTo('')

      table.timestamp('created_at')
      table.timestamp('updated_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
