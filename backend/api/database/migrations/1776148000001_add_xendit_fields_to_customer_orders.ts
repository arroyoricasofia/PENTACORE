import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'customer_orders'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('payment_method_type').nullable()
      table.string('channel_code').nullable()
      table.string('xendit_id').nullable()
      table.string('payment_url').nullable()
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('payment_method_type')
      table.dropColumn('channel_code')
      table.dropColumn('xendit_id')
      table.dropColumn('payment_url')
    })
  }
}
