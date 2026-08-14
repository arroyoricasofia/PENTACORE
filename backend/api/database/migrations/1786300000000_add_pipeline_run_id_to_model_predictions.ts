import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'model_predictions'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table
        .bigInteger('pipeline_run_id')
        .unsigned()
        .references('id')
        .inTable('pipeline_runs')
        .onDelete('CASCADE')
        .nullable()
      table.dropUnique(['sku_id', 'store_id', 'week_start'])
      table.unique(['pipeline_run_id', 'sku_id', 'store_id', 'week_start'])
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropUnique(['pipeline_run_id', 'sku_id', 'store_id', 'week_start'])
      table.unique(['sku_id', 'store_id', 'week_start'])
      table.dropColumn('pipeline_run_id')
    })
  }
}
