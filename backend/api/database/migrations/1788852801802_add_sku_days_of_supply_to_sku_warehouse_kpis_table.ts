import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'sku_warehouse_kpis'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.decimal('sku_days_of_supply', 14, 2).nullable().after('sku_turnover_90d')
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('sku_days_of_supply')
    })
  }
}
