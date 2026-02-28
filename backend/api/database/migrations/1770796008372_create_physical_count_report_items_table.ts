import { BaseSchema } from '@adonisjs/lucid/schema'
import { InventoryReportTime } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'physical_count_report_items'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.uuid('report_id').references('physical_count_reports.id').onDelete('CASCADE')
      table.integer('variation_id').unsigned().references('variations.id').onDelete('CASCADE')
      table.enum('time', Object.values(InventoryReportTime)).notNullable()
      table.integer('good').notNullable().defaultTo(0)
      table.integer('semi_damaged').notNullable().defaultTo(0)
      table.integer('damaged').notNullable().defaultTo(0)
      table.timestamp('created_at')
      table.timestamp('updated_at')

      table.unique(['report_id', 'variation_id', 'time'])
      table.index(['report_id', 'time'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
