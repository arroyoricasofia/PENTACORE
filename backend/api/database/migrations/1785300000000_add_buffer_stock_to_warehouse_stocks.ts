import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'warehouse_stocks'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.integer('buffer_stock').unsigned().defaultTo(0).notNullable()
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('buffer_stock')
    })
  }
}
