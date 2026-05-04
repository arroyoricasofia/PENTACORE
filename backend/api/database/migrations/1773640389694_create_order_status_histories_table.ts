import { BaseSchema } from '@adonisjs/lucid/schema'
import { CustomerOrderStatus } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'order_status_histories'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').primary()
      table.uuid('order_id').references('customer_orders.id').notNullable().onDelete('CASCADE')
      table.enum('status', Object.values(CustomerOrderStatus)).notNullable()
      table.timestamp('created_at')

      table.index('status', 'order_id')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
