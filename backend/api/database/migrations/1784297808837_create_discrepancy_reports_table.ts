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
      table.integer('variation_id').references('variations.id').notNullable().onDelete('CASCADE')
      table.string('reason').defaultTo('')
      table.string('status').defaultTo(DiscrepancyReportStatus.PENDING)
      table.enum('description', Object.values(DiscrepancyReportReason)).notNullable()
      table.index('variation_id')

      table.timestamp('created_at')
      table.timestamp('updated_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
