import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'variations'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.decimal('buying_price', 10, 2).nullable().after('price')
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('buying_price')
    })
  }
}
