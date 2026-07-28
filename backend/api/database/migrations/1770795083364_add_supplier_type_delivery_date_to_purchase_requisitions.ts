import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'purchase_requisitions'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.uuid('supplier_id').nullable().references('suppliers.id').onDelete('SET NULL')
      table.string('type').nullable()
      table.date('expected_delivery_date').nullable()
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('supplier_id')
      table.dropColumn('type')
      table.dropColumn('expected_delivery_date')
    })
  }
}
