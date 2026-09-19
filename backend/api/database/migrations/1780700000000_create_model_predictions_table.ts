import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'model_predictions'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table
        .bigInteger('pipeline_run_id')
        .unsigned()
        .references('id')
        .inTable('pipeline_runs')
        .onDelete('CASCADE')
        .nullable()
      // SKU identifier — references variations.sku (text, not FK enforced to allow model-side SKU codes)
      table.string('sku_id').notNullable().index()
      // Warehouse / store identifier — references warehouses.id (UUID string)
      table.string('store_id').notNullable().index()
      // Monday of the week this prediction covers
      table.date('week_start').notNullable()
      // Multi-quantile prediction bounds & uncertainty range
      table.double('predicted_demand_p10').nullable()
      table.double('predicted_demand_p50').nullable()
      table.double('predicted_demand_p90').nullable()
      table.double('uncertainty_range').nullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')

      // Compound unique key: allows safe UPSERT per pipeline run
      table.unique(['pipeline_run_id', 'sku_id', 'store_id', 'week_start'])
      table.index(['sku_id', 'store_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
