import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'customer_orders'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.text('customer_email').nullable().alter()
      table.text('customer_phone').nullable().alter()
      table.text('shipping_address').nullable().alter()
      table.text('billing_address').nullable().alter()
      table.text('xendit_id').nullable().alter()
      table.text('payment_url').nullable().alter()
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('customer_email', 255).nullable().alter()
      table.string('customer_phone', 255).nullable().alter()
      table.string('shipping_address', 255).nullable().alter()
      table.string('billing_address', 255).nullable().alter()
      table.string('xendit_id', 255).nullable().alter()
      table.string('payment_url', 255).nullable().alter()
    })
  }
}
