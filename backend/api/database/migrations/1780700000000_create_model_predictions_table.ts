import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'model_predictions'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      // SKU identifier — references variations.sku (text, not FK enforced to allow model-side SKU codes)
      table.string('sku_id').notNullable().index()
      // Warehouse / store identifier — references warehouses.id (UUID string)
      table.string('store_id').notNullable().index()
      // Monday of the week this prediction covers
      table.date('week_start').notNullable()
      // Predicted units of demand for this SKU × store × week
      table.double('predicted_demand').notNullable().defaultTo(0)
      table.timestamp('created_at')
      table.timestamp('updated_at')

      // Compound unique key: allows safe UPSERT — overwrite existing forecast for same week
      table.unique(['sku_id', 'store_id', 'week_start'])
      table.index(['sku_id', 'store_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
