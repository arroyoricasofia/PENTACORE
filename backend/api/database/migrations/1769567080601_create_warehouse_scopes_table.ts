import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'warehouse_scopes'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('user_id').references('users.id').onDelete('CASCADE')
      table.uuid('warehouse_id').references('warehouses.id').onDelete('CASCADE')
      table.primary(['user_id', 'warehouse_id'])

      table.index(['user_id', 'warehouse_id'])
      table.timestamp('created_at')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
