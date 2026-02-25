import { BaseSchema } from '@adonisjs/lucid/schema'
import { PhysicalCountReportStatus } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'physical_count_reports'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary()
      table.uuid('warehouse_id').references('warehouses.id').onDelete('CASCADE')
      table.uuid('created_by').references('users.id').onDelete('SET NULL')
      table.uuid('counted_by').references('users.id').onDelete('SET NULL')
      table.text('note').defaultTo('')
      table.date('date').notNullable()
      table
        .enum('status', Object.values(PhysicalCountReportStatus))
        .defaultTo(PhysicalCountReportStatus.OPENING_PENDING)
      table.timestamp('opening_time')
      table.timestamp('closing_time')
      table.timestamp('created_at')

      table.index(['warehouse_id', 'date'])
      table.index('status')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
