import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'inventory_orders'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.integer('expected_containers').unsigned().nullable()
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('expected_containers')
    })
  }
}
