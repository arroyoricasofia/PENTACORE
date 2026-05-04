import { BaseSchema } from '@adonisjs/lucid/schema'
import { InventoryReportTime } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'inventory_snapshots'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.uuid('warehouse_id').unsigned().references('warehouses.id').onDelete('CASCADE')
      table.date('snapshot_date').notNullable()
      table.enum('time', Object.values(InventoryReportTime)).notNullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.unique(['warehouse_id', 'snapshot_date', 'time'])

      table.index('warehouse_id')
      table.index(['snapshot_date', 'time'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
