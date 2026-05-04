import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'inventory_order_staff'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('user_id').references('users.id').notNullable()
      table.uuid('inventory_order_id').references('inventory_orders.id').notNullable()
      table.timestamp('created_at')

      table.primary(['user_id', 'inventory_order_id'])

      table.index(['user_id', 'inventory_order_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
