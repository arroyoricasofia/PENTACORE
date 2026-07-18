import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'discrepancy_report_items'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.uuid('discrepancy_report_id').references('discrepancy_reports.id').onDelete('CASCADE')
      table.integer('variation_id').references('variations.id').notNullable().onDelete('CASCADE')
      table.integer('status').notNullable()
      table.integer('semi_damaged').unsigned().notNullable().defaultTo(0)
      table.integer('damaged').unsigned().notNullable().defaultTo(0)

      table.timestamp('created_at')
      table.timestamp('updated_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
