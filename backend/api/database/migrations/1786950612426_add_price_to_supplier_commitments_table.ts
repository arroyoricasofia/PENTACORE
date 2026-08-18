import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'supplier_item_commitments'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.decimal('price', 10, 2).nullable()
      this.schema.renameTable('supplier_item_commitments', 'supplier_stocks')
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('price')
      this.schema.renameTable('supplier_stocks', 'supplier_item_commitments')
    })
  }
}
