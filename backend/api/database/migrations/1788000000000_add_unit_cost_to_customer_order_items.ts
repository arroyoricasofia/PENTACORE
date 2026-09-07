import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'customer_order_items'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.decimal('unit_cost', 10, 2).nullable()
      table.string('cost_source', 32).nullable()
      table.string('cost_source_id', 36).nullable()
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('unit_cost')
      table.dropColumn('cost_source')
      table.dropColumn('cost_source_id')
    })
  }
}
