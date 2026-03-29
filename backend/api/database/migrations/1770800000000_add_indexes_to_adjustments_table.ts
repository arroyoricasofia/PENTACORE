import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'adjustments'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.index(['status'])
      table.index(['warehouse_id'])
      table.index(['created_at'])
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropIndex(['status'])
      table.dropIndex(['warehouse_id'])
      table.dropIndex(['created_at'])
    })
  }
}
